import { readdirSync } from 'node:fs';
import { open, stat } from 'node:fs/promises';
import { join } from 'node:path';
import type { ConversazioneTrovata, ILettoreConversazioni } from '../../application/Sessioni/ILettoreConversazioni';
import { cartellaClaude } from '../Common/CartelleAgenti';

/** Claude Code chiama la cartella dei registri come la cartella di lavoro, con ogni carattere non alfanumerico cambiato in «-». */
export function nomeCartellaRegistri(cartella: string): string {
  return cartella.replace(/[^a-zA-Z0-9]/g, '-');
}

const norm = (x: string) => x.replace(/[\\/]+$/, '').replace(/\\/g, '/').toLowerCase();

/** Dall'inizio del registro: le cartelle di lavoro (campo cwd, nell'ordine in cui compaiono), la prima richiesta dell'utente,
 *  il primo istante e se l'agente ha già risposto almeno una volta. */
export function intestazioneRegistro(testo: string): { cwd: string | null; cwds: string[]; titolo: string; inizio: string | null; risposta: boolean; richiesta: boolean } {
  let cwd: string | null = null, titolo = '', inizio: string | null = null, risposta = false, richiesta = false;
  const cwds: string[] = [];
  for (const riga of testo.split('\n')) {
    if (!riga.trim()) continue;
    let v: { cwd?: unknown; type?: string; timestamp?: unknown; isMeta?: boolean; isSidechain?: boolean; message?: { content?: unknown } };
    try { v = JSON.parse(riga); } catch { continue; }
    if (typeof v.cwd === 'string') { if (!cwd) cwd = v.cwd; if (!cwds.includes(v.cwd)) cwds.push(v.cwd); }
    if (!inizio && typeof v.timestamp === 'string') inizio = v.timestamp;
    if (v.type === 'assistant' && !v.isSidechain) risposta = true;
    if (v.type === 'user' && !v.isMeta && !v.isSidechain) richiesta = true;
    if (!titolo && v.type === 'user' && !v.isMeta && !v.isSidechain) {
      const c = v.message?.content;
      const t = typeof c === 'string' ? c : Array.isArray(c) ? (c as { type?: string; text?: string }[]).find((x) => x.type === 'text')?.text ?? '' : '';
      if (t && !t.startsWith('<')) titolo = t.replace(/\s+/g, ' ').trim().slice(0, 120);
    }
  }
  return { cwd, cwds, titolo, inizio, risposta, richiesta };
}

/** Quanto si legge di ogni registro: cartella, titolo e prima risposta stanno all'inizio, e i registri arrivano a centinaia di MB. */
export const TESTA_REGISTRO = 256 * 1024;

async function leggiTesta(percorso: string, size: number): Promise<string> {
  const n = Math.min(size, TESTA_REGISTRO);
  const fh = await open(percorso, 'r');
  try {
    const buf = Buffer.alloc(n);
    const { bytesRead } = await fh.read(buf, 0, n, 0);
    let testo = buf.subarray(0, bytesRead).toString('utf8');
    // Letto a metà: l'ultima riga è tronca.
    if (size > n) testo = testo.slice(0, Math.max(0, testo.lastIndexOf('\n')));
    return testo;
  } finally { await fh.close(); }
}

export class LettoreConversazioniClaude implements ILettoreConversazioni {
  private readonly cache = new Map<string, { mtime: number; size: number; voce: ConversazioneTrovata | null }>();
  /** Al massimo tante conversazioni per cartella, le più recenti: oltre non servono a riprendere. */
  private static readonly MASSIMO = 30;

  constructor(private readonly radice = join(cartellaClaude(), 'projects')) {}

  /** Le conversazioni nate nella cartella o in una sua sottocartella (per esempio i worktree in .claude/worktrees, anche già rimossi). */
  async elenca(cartella: string): Promise<ConversazioneTrovata[]> {
    const nome = nomeCartellaRegistri(cartella);
    let cartelle: string[];
    try { cartelle = readdirSync(this.radice); } catch { return []; }
    // I nomi lunghi Claude Code li accorcia (e aggiunge un suffisso): si prendono anche quelli che iniziano uguale,
    // e si tiene solo ciò che il campo cwd del registro conferma.
    const prefisso = nome.slice(0, 60).toLowerCase();
    const n = nome.toLowerCase();
    const candidate = cartelle.filter((c) => { const x = c.toLowerCase(); return x === n || x.startsWith(n + '-') || (nome.length > 60 && x.startsWith(prefisso)); });
    const file: { percorso: string; mtime: number; size: number; id: string; gruppo: string }[] = [];
    for (const c of candidate) {
      let voci: string[];
      try { voci = readdirSync(join(this.radice, c)); } catch { continue; }
      for (const v of voci) {
        if (!v.endsWith('.jsonl')) continue;
        const percorso = join(this.radice, c, v);
        try { const s = await stat(percorso); if (s.isFile()) file.push({ percorso, mtime: s.mtimeMs, size: s.size, id: v.slice(0, -6), gruppo: c }); } catch { /* sparito */ }
      }
    }
    file.sort((a, b) => b.mtime - a.mtime);
    // Le più recenti per ogni cartella dei registri: una cartella molto usata non nasconde quelle dei worktree.
    const perGruppo = new Map<string, number>();
    const scelti = file.filter((f) => { const k = (perGruppo.get(f.gruppo) ?? 0) + 1; perGruppo.set(f.gruppo, k); return k <= LettoreConversazioniClaude.MASSIMO; });
    const risultato: ConversazioneTrovata[] = [];
    const base = norm(cartella);
    for (const f of scelti) {
      const c = this.cache.get(f.percorso);
      let voce: ConversazioneTrovata | null;
      if (c && c.mtime === f.mtime && c.size === f.size) voce = c.voce;
      else {
        const testo = await leggiTesta(f.percorso, f.size).catch(() => '');
        const { cwd, cwds, titolo, inizio, risposta, richiesta } = intestazioneRegistro(testo);
        // Claude Code ritrova la conversazione dalla cartella i cui registri la contengono: fra le cartelle di lavoro del registro vale quella che dà quel nome.
        const g = f.gruppo.toLowerCase();
        const dove = cwds.find((x) => nomeCartellaRegistri(x).toLowerCase() === g) ?? cwds.find((x) => g.startsWith(nomeCartellaRegistri(x).toLowerCase().slice(0, 60))) ?? cwd;
        // Una conversazione conta se l'utente ha chiesto qualcosa (anche solo un comando) e l'agente ha risposto, o il registro va oltre la parte letta.
        const valida = richiesta && (risposta || f.size > TESTA_REGISTRO);
        voce = valida ? { id: f.id, cartella: dove ?? cartella, titolo: titolo || '(senza testo)', inizio, ultimo: new Date(f.mtime).toISOString() } : null;
        this.cache.set(f.percorso, { mtime: f.mtime, size: f.size, voce });
      }
      if (!voce) continue;
      const dove = norm(voce.cartella);
      if (dove === base || dove.startsWith(base + '/')) risultato.push(voce);
    }
    return risultato;
  }
}
