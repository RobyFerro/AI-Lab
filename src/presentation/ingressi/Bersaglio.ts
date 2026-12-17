import type { BersaglioCopia } from '../../application/Versioni/BersaglioCopia';

/** Dal renderer: l'id di una sessione, oppure { idProgetto, percorso } per una copia del progetto. */
export function aBersaglio(x: unknown): BersaglioCopia {
  if (x && typeof x === 'object') {
    const o = x as { idProgetto?: unknown; percorso?: unknown };
    return { idProgetto: String(o.idProgetto ?? ''), percorso: String(o.percorso ?? '') };
  }
  return String(x ?? '');
}
