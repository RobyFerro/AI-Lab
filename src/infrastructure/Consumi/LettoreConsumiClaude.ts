import { cartellaClaude } from '../Common/CartelleAgenti';
import { readdirSync, statSync } from 'node:fs';
import { open, readdir, stat } from 'node:fs/promises';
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
export function leggiRegistroClaude(testo: string | readonly Voce[], giorno: string, secondari: readonly (string | readonly Voce[])[] = []): Consumi {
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

  const righe = function* (t: string | readonly Voce[]) {
    if (typeof t !== 'string') { yield* t; return; }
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
    for (const v of righe(t)) {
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

type Contenuto = { type?: string; name?: string; id?: string; input?: Record<string, unknown>; tool_use_id?: string; content?: unknown; is_error?: boolean; text?: string };

/** Il testo di un campo dell'input di uno strumento, accorciato: serve solo al dettaglio delle azioni. */
const corto = (x: unknown, n = 200) => (typeof x === 'string' ? x.slice(0, n) : undefined);

/**
 * Una voce del registro ridotta a ciò che leggiRegistroClaude usa: tipo, istanti, uso dei token, nomi e dettagli degli
 * strumenti, l'esito dei soli git commit. Il resto (testi, file letti, uscite dei comandi) pesa centinaia di MB nei
 * registri lunghi e non serve ai consumi. commit: gli id dei Bash con git commit già visti nello stesso registro.
 */
export function snellisci(v: Voce, commit: Set<string>): Voce | undefined {
  // Le altre voci contano solo per il primo e l'ultimo istante della conversazione.
  if (v.type !== 'user' && v.type !== 'assistant') return v.timestamp ? { type: v.type, timestamp: v.timestamp } : undefined;
  const m = v.message;
  const out: Voce = { type: v.type, timestamp: v.timestamp, isSidechain: v.isSidechain, isMeta: v.isMeta };
  if (!m) return out;
  let content: unknown;
  if (typeof m.content === 'string') content = m.content.slice(0, 1);
  else if (Array.isArray(m.content)) {
    const parti: Contenuto[] = [];
    for (const x of m.content as Contenuto[]) {
      if (x.type === 'text') parti.push({ type: 'text' });
      else if (x.type === 'tool_use' && x.name) {
        const i = x.input ?? {};
        const command = typeof i.command === 'string' ? i.command : undefined;
        const commitQui = (x.name === 'Bash' || x.name === 'PowerShell') && !!x.id && !!command && eComandoCommit(command);
        if (commitQui) commit.add(x.id!);
        parti.push({ type: 'tool_use', name: x.name, id: x.id, input: {
          file_path: corto(i.file_path, 1000), notebook_path: corto(i.notebook_path, 1000), path: corto(i.path, 1000),
          // Il comando intero solo per i commit (lo rilegge eComandoCommit); per gli altri basta la prima riga.
          command: commitQui ? command : command?.split('\n')[0]!.slice(0, 200),
          pattern: corto(i.pattern), url: corto(i.url), description: corto(i.description),
        } });
      } else if (x.type === 'tool_result' && x.tool_use_id && commit.has(x.tool_use_id)) {
        parti.push({ type: 'tool_result', tool_use_id: x.tool_use_id, content: x.content, is_error: x.is_error });
      }
    }
    content = parti;
  }
  out.message = { id: m.id, model: m.model, role: m.role, content, usage: m.usage };
  return out;
}

/** Le voci (ridotte) di un testo di registro, come le legge RegistroInCrescita. */
export function vociSubagente(testo: string): Voce[] {
  const commit = new Set<string>(), out: Voce[] = [];
  for (const riga of testo.split('\n')) {
    if (!riga.trim()) continue;
    try { const v = snellisci(JSON.parse(riga) as Voce, commit); if (v) out.push(v); } catch { /* riga incompleta */ }
  }
  return out;
}

const PEZZO = 4 * 1024 * 1024;

/** Letture di registri contemporanee: all'avvio arrivano tutte insieme (decine di sessioni, centinaia di subagent). */
const MASSIME_LETTURE = 2;
let lettureAttive = 0;
const inAttesa: (() => void)[] = [];
async function conTurno<T>(f: () => Promise<T>): Promise<T> {
  if (lettureAttive >= MASSIME_LETTURE) await new Promise<void>((ok) => inAttesa.push(ok));
  else lettureAttive++;
  try { return await f(); } finally { const dopo = inAttesa.shift(); if (dopo) dopo(); else lettureAttive--; }
}
/** Cede il passo agli altri eventi del processo principale fra un pezzo e l'altro. */
const respira = () => new Promise<void>((ok) => setImmediate(ok));

/**
 * Un registro JSONL che cresce solo in coda: si legge una volta, poi solo i byte aggiunti, a pezzi, e si tengono le
 * voci ridotte. Se il file si accorcia (riscritto) si riparte da capo. Una lettura alla volta per registro.
 */
export class RegistroInCrescita {
  private letti = 0;
  private resto: Buffer = Buffer.alloc(0);
  private commit = new Set<string>();
  private _voci: Voce[] = [];
  private inCorso?: Promise<readonly Voce[]>;

  constructor(readonly percorso: string) {}

  /** Le voci fino a size byte (la dimensione appena letta con stat). */
  aggiorna(size: number): Promise<readonly Voce[]> {
    return (this.inCorso ??= conTurno(() => this.leggiFino(size)).finally(() => { this.inCorso = undefined; }));
  }

  private async leggiFino(size: number): Promise<readonly Voce[]> {
    if (size < this.letti) { this.letti = 0; this.resto = Buffer.alloc(0); this.commit = new Set(); this._voci = []; }
    if (size === this.letti) return this._voci;
    const fh = await open(this.percorso, 'r');
    try {
      const buf = Buffer.alloc(Math.min(PEZZO, size - this.letti));
      while (this.letti < size) {
        const { bytesRead } = await fh.read(buf, 0, Math.min(buf.length, size - this.letti), this.letti);
        if (bytesRead === 0) break;
        this.letti += bytesRead;
        // Si divide sui byte «\n»: in UTF-8 non cadono mai dentro un carattere.
        let pezzo = this.resto.length ? Buffer.concat([this.resto, buf.subarray(0, bytesRead)]) : buf.subarray(0, bytesRead);
        const ultimo = pezzo.lastIndexOf(0x0a);
        if (ultimo < 0) { this.resto = Buffer.from(pezzo); continue; }
        this.resto = Buffer.from(pezzo.subarray(ultimo + 1));
        pezzo = pezzo.subarray(0, ultimo);
        for (const riga of pezzo.toString('utf8').split('\n')) {
          if (!riga.trim()) continue;
          try { const v = snellisci(JSON.parse(riga) as Voce, this.commit); if (v) this._voci.push(v); } catch { /* riga estranea */ }
        }
        await respira();
      }
    } finally { await fh.close(); }
    // Un'ultima riga senza «\n» finale ma già intera (registro fermo) conta; se è a metà, la prossima lettura la completa.
    if (this.resto.length) {
      try { const v = snellisci(JSON.parse(this.resto.toString('utf8')) as Voce, this.commit); if (v) { this._voci.push(v); this.resto = Buffer.alloc(0); } } catch { /* a metà */ }
    }
    return this._voci;
  }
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
  /** Ogni registro (conversazione e subagent) letto in modo incrementale, con le sole voci ridotte. */
  private readonly registri = new Map<string, RegistroInCrescita>();
  /** Una sola lettura alla volta per conversazione: più richieste insieme aspettano la stessa. */
  private readonly inCorso = new Map<string, Promise<Consumi | undefined>>();
  /** Intervallo minimo fra due letture complete dello stesso registro mentre cresce. */
  private static readonly PAUSA_MS = 2000;

  constructor(private readonly radice = join(cartellaClaude(), 'projects')) {}

  async leggi(agente: string, idConversazione: string, giorno: string): Promise<Consumi | undefined> {
    if (agente !== 'claude') return undefined;
    const k = idConversazione + '|' + giorno;
    let p = this.inCorso.get(k);
    if (!p) { p = this.leggiOra(idConversazione, giorno).finally(() => this.inCorso.delete(k)); this.inCorso.set(k, p); }
    return p;
  }

  private registro(percorso: string): RegistroInCrescita {
    let r = this.registri.get(percorso);
    if (!r) { r = new RegistroInCrescita(percorso); this.registri.set(percorso, r); }
    return r;
  }

  private async leggiOra(idConversazione: string, giorno: string): Promise<Consumi | undefined> {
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
    const voci = await Promise.all(secondari.map((s) => this.registro(s.percorso).aggiorna(s.size).catch((): readonly Voce[] => [])));
    let principali: readonly Voce[];
    try { principali = await this.registro(file).aggiorna(info.size); } catch { return c?.consumi; }
    const consumi = leggiRegistroClaude(principali, giorno, voci);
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
