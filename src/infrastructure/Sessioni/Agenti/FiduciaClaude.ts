import { fileConfigClaude } from '../../Common/CartelleAgenti';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

/**
 * Se Claude Code chiederà di fidarsi della cartella: lo dice ~/.claude.json (projects[cartella].hasTrustDialogAccepted),
 * e la fiducia data a una cartella vale per le sue sottocartelle. Senza file leggibile si assume che chieda.
 */
export function chiedeFiducia(cartella: string, fileConfig = fileConfigClaude()): boolean {
  let progetti: Record<string, { hasTrustDialogAccepted?: boolean }>;
  try { progetti = (JSON.parse(readFileSync(fileConfig, 'utf8')) as { projects?: typeof progetti }).projects ?? {}; } catch { return true; }
  const fidate = new Set(Object.entries(progetti).filter(([, v]) => v?.hasTrustDialogAccepted).map(([k]) => norm(k)));
  let c = resolve(cartella);
  for (;;) {
    if (fidate.has(norm(c))) return false;
    const su = dirname(c);
    if (su === c) return true;
    c = su;
  }
}

const norm = (p: string) => p.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
