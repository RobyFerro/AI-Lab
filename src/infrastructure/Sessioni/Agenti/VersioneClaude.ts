import { execFileSync } from 'node:child_process';

export type Versione = readonly [number, number, number];

/** Gli hook HTTP sono provati con la 2.1.352. Esistono da prima, ma non so da quale versione: in dubbio resta lo script. */
const MINIMA_HOOK_HTTP: Versione = [2, 1, 352];
/** Il pilota del browser usa opzioni della riga di comando provate con la 2.1.352: con una più vecchia potrebbe non partire, e browser_task non si offre. */
const MINIMA_PILOTA: Versione = [2, 1, 352];

/** "2.1.352 (Claude Code)" → [2, 1, 352]; null se non si legge. */
export function leggiVersione(testo: string): [number, number, number] | null {
  const m = /(\d+)\.(\d+)\.(\d+)/.exec(testo);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

function almeno(v: Versione | null, minima: Versione): boolean {
  if (!v) return false;
  for (let i = 0; i < 3; i++) if (v[i] !== minima[i]) return v[i]! > minima[i]!;
  return true;
}

export function accettaHookHttp(v: Versione | null): boolean { return almeno(v, MINIMA_HOOK_HTTP); }
export function accettaPilota(v: Versione | null): boolean { return almeno(v, MINIMA_PILOTA); }

const note = new Map<string, Versione | null>();

/** Chiede la versione al programma una volta per percorso (e per avvio di AI Lab); null se non risponde. */
export function versioneClaude(programma: string): Versione | null {
  if (note.has(programma)) return note.get(programma) ?? null;
  let v: Versione | null = null;
  try {
    const cmd = /\.(cmd|bat)$/i.test(programma);
    const out = execFileSync(cmd ? 'cmd.exe' : programma, cmd ? ['/d', '/c', programma, '--version'] : ['--version'], { encoding: 'utf8', timeout: 8000, windowsHide: true });
    v = leggiVersione(out);
  } catch { v = null; }
  note.set(programma, v);
  return v;
}
