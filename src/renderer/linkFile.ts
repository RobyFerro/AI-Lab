/**
 * Dove porta un link a un file scritto da Claude: «src/a.ts», «src/a.ts:12», «src/a.ts#L12», «C:/repo/src/a.ts:12:5».
 * Relativo alla cartella della sessione; un percorso assoluto vale solo se sta dentro quella cartella. null: non è un file da aprire qui.
 */
export interface BersaglioFile { readonly percorso: string; readonly riga?: number }

const SCHEMA = /^[a-z][a-z0-9+.-]+:/i;
const UNITA = /^[a-z]:[\\/]/i;

export function bersaglioFile(href: string, cartella: string): BersaglioFile | null {
  let p = href.trim();
  try { p = decodeURIComponent(p); } catch { /* resta com'è */ }
  // «LEGGIMI.md:12» ha la forma di uno schema, ma dopo i due punti c'è solo la riga: è un file.
  const schema = SCHEMA.exec(p);
  if (!p || p.startsWith('#') || (schema && !UNITA.test(p) && !/^\d+(?::\d+)?(?:#.*)?$/.test(p.slice(schema[0].length)))) return null;
  let riga: number | undefined;
  const ancora = /#L(\d+)(?:C\d+)?(?:-L?\d+)?$/i.exec(p);
  if (ancora) { riga = Number(ancora[1]); p = p.slice(0, ancora.index); }
  p = p.split(/[?#]/)[0] ?? '';
  const sufisso = /:(\d+)(?::\d+)?$/.exec(p);
  if (sufisso) { riga ??= Number(sufisso[1]); p = p.slice(0, sufisso.index); }
  p = p.replace(/\\/g, '/');
  if (UNITA.test(p) || p.startsWith('/')) {
    const base = cartella.replace(/\\/g, '/').replace(/\/+$/, '');
    if (!base || !p.toLowerCase().startsWith(base.toLowerCase() + '/')) return null;
    p = p.slice(base.length + 1);
  }
  const parti: string[] = [];
  for (const x of p.split('/')) {
    if (!x || x === '.') continue;
    if (x === '..') { if (!parti.length) return null; parti.pop(); } else parti.push(x);
  }
  if (!parti.length) return null;
  return { percorso: parti.join('/'), ...(riga && riga > 0 ? { riga } : {}) };
}

/** Estensioni di file che Claude cita spesso fra apici inversi: «ui.destro» non è un file, «main.ts» sì. */
const ESTENSIONI = 'ts|tsx|js|jsx|cjs|mjs|svelte|vue|json|jsonl|md|mdx|css|scss|less|html|htm|xml|yml|yaml|toml|ini|cfg|conf|txt|log|csv|sql|sh|bash|ps1|psm1|bat|cmd|py|rb|go|rs|java|kt|kts|cs|csproj|sln|fs|vb|c|h|cpp|hpp|swift|php|lua|r|gradle|lock|env|gitignore|dockerfile|gx|png|jpe?g|gif|svg|webp';
const CODICE_FILE = new RegExp('^(?:[a-z]:[\\\\/]|\\.{0,2}[\\\\/])?(?:[\\w@.+-]+[\\\\/])*[\\w@+-][\\w@.+-]*\\.(?:' + ESTENSIONI + ')(?::\\d+(?::\\d+)?)?$', 'i');

/** Il testo di un `codice` in linea che è il percorso di un file (con la riga, se c'è). */
export const eCodiceFile = (testo: string): boolean => testo.length <= 300 && CODICE_FILE.test(testo.trim());
