import { execFileSync } from 'node:child_process';

/** Claude Code accetta --agents dalla 2.1.242: prima esce con errore all'avvio. */
const MINIMA_AGENTS: readonly [number, number, number] = [2, 1, 242];

/** "2.1.352 (Claude Code)" → [2, 1, 352]; null se non si legge. */
export function leggiVersione(testo: string): [number, number, number] | null {
  const m = /(\d+)\.(\d+)\.(\d+)/.exec(testo);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

export function accettaAgents(v: readonly [number, number, number] | null): boolean {
  if (!v) return false;
  for (let i = 0; i < 3; i++) if (v[i] !== MINIMA_AGENTS[i]) return v[i]! > MINIMA_AGENTS[i]!;
  return true;
}

const note = new Map<string, boolean>();

/** Chiede la versione al programma una volta per percorso (e per avvio di AI Lab). In dubbio, no: un'opzione sconosciuta impedirebbe l'avvio. */
export function claudeAccettaAgents(programma: string): boolean {
  const n = note.get(programma);
  if (n !== undefined) return n;
  let si = false;
  try {
    const cmd = /\.(cmd|bat)$/i.test(programma);
    const out = execFileSync(cmd ? 'cmd.exe' : programma, cmd ? ['/d', '/c', programma, '--version'] : ['--version'], { encoding: 'utf8', timeout: 8000, windowsHide: true });
    si = accettaAgents(leggiVersione(out));
  } catch { si = false; }
  note.set(programma, si);
  return si;
}
