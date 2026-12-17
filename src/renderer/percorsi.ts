/** Percorsi relativi con «/»: unisce e risolve «.» e «..»; null se esce dalla radice. */
export function unisci(base: string, rel: string): string | null {
  const parti = rel.startsWith('/') ? [] : base.split('/').filter(Boolean);
  for (const p of rel.split('/')) {
    if (!p || p === '.') continue;
    if (p === '..') { if (!parti.length) return null; parti.pop(); } else parti.push(p);
  }
  return parti.join('/');
}

export const cartellaDi = (p: string) => p.split('/').slice(0, -1).join('/');

/** L'identificativo di un titolo, come lo fa GitHub: minuscole, spazi in trattini, niente punteggiatura. */
export function ancora(testo: string): string {
  return testo.trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-');
}

export const eMarkdown = (p: string) => /\.(md|markdown|mdx)$/i.test(p);
