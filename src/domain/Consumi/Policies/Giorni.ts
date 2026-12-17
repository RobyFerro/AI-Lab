/** I giorni locali (aaaa-mm-gg) che finiscono con quello indicato, dal più vecchio: per «gli ultimi 7 giorni». */
export function ultimiGiorni(giorno: string, quanti: number): string[] {
  const [a, m, g] = giorno.split('-').map(Number) as [number, number, number];
  const out: string[] = [];
  for (let i = quanti - 1; i >= 0; i--) {
    const d = new Date(a, m - 1, g - i);
    out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
  }
  return out;
}
