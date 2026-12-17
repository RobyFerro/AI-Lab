import { cartellaClaude } from '../Common/CartelleAgenti';
import { readdirSync, statSync } from 'node:fs';
import { readdir, readFile, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import type { Consumi, ILettoreConsumi } from '../../application/Consumi/ILettoreConsumi';
import { eComandoCommit, hashDaUscitaCommit } from '../../domain/Versioni/Policies/Attribuzione';

export interface Voce {
  type?: string;
  timestamp?: string;
  isSidechain?: boolean;
  isMeta?: boolean;
  message?: {
    id?: string;
    model?: string;
    role?: string;
    content?: unknown;
    usage?: { input_tokens?: number; output_tokens?: number; cache_read_input_tokens?: number; cache_creation_input_tokens?: number };
  };
}

const giornoLocale = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function eRichiestaUtente(v: Voce): boolean {
  if (v.type !== 'user' || v.isMeta || v.isSidechain) return false;
  const c = v.message?.content;
  if (typeof c === 'string') return !c.startsWith('<');
  return Array.isArray(c) && c.some((x) => (x as { type?: string }).type === 'text');
}

function dettaglioStrumento(input: Record<string, unknown> | undefined): string {
  if (!input) return '';
  const v = input.file_path ?? input.path ?? input.command ?? input.pattern ?? input.url ?? input.description ?? '';
  const t = String(v);
  return input.file_path || input.path ? basename(t) : t.split('\n')[0]!.slice(0, 80);
}

/**
 * Traduce il registro JSONL di Claude Code in consumi. Tollera righe e campi sconosciuti.
 * secondari: i registri dei subagent e degli agenti dei workflow (`<id>/subagents/**\/agent-*.jsonl`). I loro token,
 * strumenti, file e commit contano per la sessione; turni, durate, modello e contesto restano quelli della conversazione.
 */
export function leggiRegistroClaude(testo: string, giorno: string, secondari: readonly (string | readonly Voce[])[] = []): Consumi {
  let modello: string | null = null, inizio: string | null = null, ultimo: string | null = null;
  let ingresso = 0, uscita = 0, cacheLetta = 0, cacheScritta = 0, contesto = 0;
  const perTurno: number[] = [];
  /** Quando è iniziato ogni turno: i token di un subagent vanno al turno in cui ha lavorato. */
  const iniziTurni: string[] = [];
  let tokenSubagenti = 0, subagentiAttivi = 0;
  const durataTurni: number[] = [];
  const azioni: { ora: string; strumento: string; dettaglio: string }[] = [];
  const perGiorno: Record<string, { token: number; durata: number; turni: number; cacheLetta: number }> = {};
  const giornata = (iso: string) => (perGiorno[giornoLocale(iso)] ??= { token: 0, durata: 0, turni: 0, cacheLetta: 0 });
  const visti = new Set<string>();
  const toccati = new Set<string>();
  const comandiCommit = new Set<string>();
  const commitFatti = new Set<string>();
  let inizioTurno: string | null = null, fineTurno: string | null = null;

  const chiudiTurno = () => {
    if (inizioTurno && fineTurno) {
      const ms = Math.max(0, Date.parse(fineTurno) - Date.parse(inizioTurno));
      durataTurni.push(ms);
      giornata(inizioTurno).durata += ms;
    }
    inizioTurno = null; fineTurno = null;
  };

  const righe = function* (t: string) {
    for (const riga of t.split('\n')) {
      if (!riga.trim()) continue;
      try { yield JSON.parse(riga) as Voce; } catch { /* riga incompleta o estranea */ }
    }
  };
  /** Strumenti, file toccati e commit: valgono per la conversazione e per i suoi subagent. */
  const leggiStrumenti = (v: Voce) => {
    if (v.type === 'user' && comandiCommit.size && Array.isArray(v.message?.content)) {
      for (const x of v.message.content as { type?: string; tool_use_id?: string; content?: unknown; is_error?: boolean }[]) {
        if (x.type !== 'tool_result' || !x.tool_use_id || !comandiCommit.delete(x.tool_use_id) || x.is_error) continue;
        const testo = typeof x.content === 'string' ? x.content : Array.isArray(x.content) ? (x.content as { text?: string }[]).map((t) => t.text ?? '').join('\n') : '';
        for (const h of hashDaUscitaCommit(testo)) commitFatti.add(h);
      }
    }
    if (v.type !== 'assistant' || !Array.isArray(v.message?.content)) return;
    for (const x of v.message.content as { type?: string; name?: string; input?: Record<string, unknown> }[]) {
      if (x.type === 'tool_use' && x.name) {
        azioni.push({ ora: v.timestamp ?? '', strumento: x.name, dettaglio: dettaglioStrumento(x.input) });
        const f = x.input?.file_path ?? x.input?.notebook_path;
        if (/^(Write|Edit|MultiEdit|NotebookEdit)$/.test(x.name) && typeof f === 'string') toccati.add(f);
        const id = (x as { id?: string }).id;
        if ((x.name === 'Bash' || x.name === 'PowerShell') && id && typeof x.input?.command === 'string' && eComandoCommit(x.input.command)) comandiCommit.add(id);
      }
    }
  };
  /** I token di una risposta, una volta sola per id (Claude Code scrive una riga per blocco della stessa risposta). */
  const usoNuovo = (v: Voce) => {
    const m = v.message, u = m?.usage;
    if (!m || !u || (m.id && visti.has(m.id))) return undefined;
    if (m.id) visti.add(m.id);
    return { i: u.input_tokens ?? 0, o: u.output_tokens ?? 0, cr: u.cache_read_input_tokens ?? 0, cw: u.cache_creation_input_tokens ?? 0 };
  };

  for (const v of righe(testo)) {
    if (v.timestamp) { inizio ??= v.timestamp; ultimo = v.timestamp; }
    // L'esito di un Bash con git commit arriva nella voce «user» successiva, come tool_result.
    leggiStrumenti(v);
    if (eRichiestaUtente(v)) {
      chiudiTurno();
      inizioTurno = v.timestamp ?? null;
      perTurno.push(0); iniziTurni.push(v.timestamp ?? '');
      if (v.timestamp) giornata(v.timestamp).turni++;
      continue;
    }
    if (v.type !== 'assistant' || !v.message) continue;
    if (v.timestamp) fineTurno = v.timestamp;
    const m = v.message;
    if (m.model && m.model !== '<synthetic>') modello = m.model;
    const uso = usoNuovo(v);
    if (!uso) continue;
    const { i, o, cr, cw } = uso;
    ingresso += i; uscita += o; cacheLetta += cr; cacheScritta += cw;
    if (!v.isSidechain) contesto = i + cr + cw;
    if (perTurno.length === 0) { perTurno.push(0); iniziTurni.push(v.timestamp ?? ''); }
    perTurno[perTurno.length - 1]! += i + o + cw;
    if (v.timestamp) { const g = giornata(v.timestamp); g.token += i + o + cw; g.cacheLetta += cr; }
  }
  chiudiTurno();

  for (const t of secondari) {
    let haLavorato = false;
    for (const v of typeof t === 'string' ? righe(t) : t) {
      leggiStrumenti(v);
      if (v.type !== 'assistant') continue;
      const uso = usoNuovo(v);
      if (!uso) continue;
      haLavorato = true;
      const { i, o, cr, cw } = uso;
      ingresso += i; uscita += o; cacheLetta += cr; cacheScritta += cw; tokenSubagenti += i + o + cw;
      if (v.timestamp && (!ultimo || v.timestamp > ultimo)) ultimo = v.timestamp;
      // Il turno in corso quando il subagent ha risposto (i timestamp sono ISO in UTC: si confrontano come testo).
      let k = iniziTurni.length - 1;
      while (k > 0 && v.timestamp && iniziTurni[k]! > v.timestamp) k--;
      if (k < 0) { perTurno.push(0); iniziTurni.push(v.timestamp ?? ''); k = 0; }
      perTurno[k]! += i + o + cw;
      if (v.timestamp) { const g = giornata(v.timestamp); g.token += i + o + cw; g.cacheLetta += cr; }
    }
    if (haLavorato) subagentiAttivi++;
  }
  if (secondari.length) azioni.sort((a, b) => a.ora.localeCompare(b.ora));
  const oggi = perGiorno[giorno] ?? { token: 0, durata: 0, turni: 0, cacheLetta: 0 };
  return { modello, inizio, ultimo, turni: perTurno.length, ingresso, uscita, cacheLetta, cacheScritta, contesto, perTurno, durataTurni, azioni, oggi, perGiorno, fileToccati: [...toccati], commitFatti: [...commitFatti], subagenti: { numero: subagentiAttivi, token: tokenSubagenti } };
}

/**
 * Le sole righe di un registro di subagent che contano per i consumi (risposte ed esiti degli strumenti), già lette:
 * un subagent finito non cambia più, e rileggere decine di MB a ogni aggiornamento del report peserebbe sull'interfaccia.
 */
export function vociSubagente(testo: string): Voce[] {
  const out: Voce[] = [];
  for (const riga of testo.split('\n')) {
    if (!riga.includes('"assistant"') && !riga.includes('tool_result')) continue;
    try { const v = JSON.parse(riga) as Voce; if (v.type === 'assistant' || v.type === 'user') out.push(v); } catch { /* riga incompleta */ }
  }
  return out;
}

/** I registri dei subagent (`agent-*.jsonl`) sotto la cartella data, workflow compresi; le chiamate di servizio (model-calls) no. */
export async function registriSubagenti(cartella: string): Promise<{ percorso: string; mtime: number; size: number }[]> {
  const out: { percorso: string; mtime: number; size: number }[] = [];
  const visita = async (dir: string, profondita: number): Promise<void> => {
    let voci: import('node:fs').Dirent[];
    try { voci = await readdir(dir, { withFileTypes: true }); } catch { return; }
    for (const v of voci) {
      const p = join(dir, v.name);
      if (v.isDirectory()) { if (profondita < 3 && v.name !== 'model-calls') await visita(p, profondita + 1); }
      else if (/^agent-.*\.jsonl$/.test(v.name)) { try { const s = await stat(p); out.push({ percorso: p, mtime: s.mtimeMs, size: s.size }); } catch { /* sparito */ } }
    }
  };
  await visita(cartella, 0);
  return out.sort((a, b) => a.percorso.localeCompare(b.percorso));
}

/** Il registro di una conversazione di Claude Code: ~/.claude/projects/<cartella codificata>/<id>.jsonl. */
export class LettoreConsumiClaude implements ILettoreConsumi {
  private readonly percorsi = new Map<string, string>();
  private readonly cache = new Map<string, { firma: string; giorno: string; letto: number; consumi: Consumi }>();
  /** Le voci già lette di ogni registro di subagent, finché data e dimensione non cambiano. */
  private readonly vociSecondarie = new Map<string, { mtime: number; size: number; voci: Voce[] }>();
  /** Intervallo minimo fra due letture complete dello stesso registro mentre cresce. */
  private static readonly PAUSA_MS = 2000;

  constructor(private readonly radice = join(cartellaClaude(), 'projects')) {}

  async leggi(agente: string, idConversazione: string, giorno: string): Promise<Consumi | undefined> {
    if (agente !== 'claude') return undefined;
    const file = this.trova(idConversazione);
    if (!file) return undefined;
    const adesso = Date.now();
    const c = this.cache.get(file);
    if (c && c.giorno === giorno && adesso - c.letto < LettoreConsumiClaude.PAUSA_MS) return c.consumi;
    let info: { mtimeMs: number; size: number };
    try { info = await stat(file); } catch { this.percorsi.delete(idConversazione); return undefined; }
    // Subagent e agenti dei workflow scrivono ciascuno il proprio registro, accanto alla conversazione.
    const secondari = await registriSubagenti(join(file.slice(0, -'.jsonl'.length), 'subagents'));
    const firma = [[file, info.mtimeMs, info.size], ...secondari.map((s) => [s.percorso, s.mtime, s.size])].join('|');
    if (c && c.giorno === giorno && c.firma === firma) { c.letto = adesso; return c.consumi; }
    const voci = await Promise.all(secondari.map(async (s) => {
      const noto = this.vociSecondarie.get(s.percorso);
      if (noto && noto.mtime === s.mtime && noto.size === s.size) return noto.voci;
      const v = vociSubagente(await readFile(s.percorso, 'utf8').catch(() => ''));
      this.vociSecondarie.set(s.percorso, { mtime: s.mtime, size: s.size, voci: v });
      return v;
    }));
    const consumi = leggiRegistroClaude(await readFile(file, 'utf8'), giorno, voci);
    this.cache.set(file, { firma, giorno, letto: adesso, consumi });
    return consumi;
  }

  async esisteConversazione(agente: string, idConversazione: string): Promise<boolean | undefined> {
    if (agente !== 'claude') return undefined;
    const f = this.trova(idConversazione);
    if (!f) return false;
    try { await stat(f); return true; } catch { this.percorsi.delete(idConversazione); return false; }
  }

  private trova(id: string): string | undefined {
    const noto = this.percorsi.get(id);
    if (noto) return noto;
    let cartelle: string[];
    try { cartelle = readdirSync(this.radice); } catch { return undefined; }
    for (const c of cartelle) {
      const f = join(this.radice, c, `${id}.jsonl`);
      try { statSync(f); this.percorsi.set(id, f); return f; } catch { /* non è qui */ }
    }
    return undefined;
  }
}
