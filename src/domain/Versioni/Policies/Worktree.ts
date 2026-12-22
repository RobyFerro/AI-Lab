/** Il nome di un worktree diventa una cartella e una parte del ramo: lettere minuscole, cifre, «-», «_», «.»; da 1 a 60. */
export function normalizzaNomeWorktree(nome: string): string | undefined {
  const n = nome.trim().toLowerCase().replace(/\s+/g, '-');
  return /^[a-z0-9][a-z0-9._-]{0,59}$/.test(n) && !n.includes('..') ? n : undefined;
}

/** Dove AI Lab crea i worktree di un repository: accanto, in «<cartella>.worktrees», come nel prototipo. */
export function cartellaWorktree(cartellaRepository: string, nome: string): string {
  const base = cartellaRepository.replace(/[\\/]+$/, '');
  return `${base}.worktrees\\${nome}`;
}

export type OrigineCopia = 'principale' | 'ade' | 'claude' | 'altro';

/** Chi ha creato una copia di lavoro, letto dal suo percorso (le convenzioni di AI Lab e di Claude Code). */
export function origineCopia(percorso: string, principale: boolean, cartellaRepository: string): OrigineCopia {
  if (principale) return 'principale';
  const p = percorso.replace(/\//g, '\\').toLowerCase();
  if (p.includes('\\.claude\\worktrees\\')) return 'claude';
  if (p.startsWith(cartellaRepository.replace(/[\\/]+$/, '').replace(/\//g, '\\').toLowerCase() + '.worktrees\\')) return 'ade';
  return 'altro';
}

/** Un ramo valido per Git, in forma prudente: niente spazi, «..», «~^:?*[\\», né «/» in testa o in coda, né «-» in testa (Git la leggerebbe come opzione). */
export function eRamoValido(ramo: string): boolean {
  return /^[A-Za-z0-9._\/-]{1,120}$/.test(ramo) && !ramo.includes('..') && !/^[\/-]/.test(ramo) && !ramo.endsWith('/') && !ramo.endsWith('.lock');
}
