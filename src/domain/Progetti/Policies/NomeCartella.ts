/** Nomi che Windows riserva: una cartella non può chiamarsi così (nemmeno con un'estensione). */
const RISERVATI = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\..*)?$/i;

/** Il nome di una cartella nuova, valido su Windows; undefined se non va bene. */
export function normalizzaNomeCartella(nome: string): string | undefined {
  const n = nome.trim();
  if (n.length === 0 || n.length > 80) return undefined;
  if (/[<>:"/\\|?*]/.test(n) || [...n].some((c) => c.charCodeAt(0) < 32)) return undefined;
  if (n.endsWith('.') || n === '..' || RISERVATI.test(n)) return undefined;
  return n;
}
