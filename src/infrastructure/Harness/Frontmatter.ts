/** Legge «name» e «description» dall'intestazione YAML di un file markdown. Tollera valori tra virgolette e blocchi «>» o «|». */
export function leggiFrontmatter(testoGrezzo: string): { name?: string; description?: string; corpo: string } {
  const testo = testoGrezzo.charCodeAt(0) === 0xfeff ? testoGrezzo.slice(1) : testoGrezzo;
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(testo);
  if (!m) return { corpo: testo };
  const righe = m[1]!.split(/\r?\n/);
  const out: Record<string, string> = {};
  for (let i = 0; i < righe.length; i++) {
    const r = /^([A-Za-z_-]+):\s*(.*)$/.exec(righe[i]!);
    if (!r) continue;
    let valore = r[2]!.trim();
    if (valore === '>' || valore === '|' || valore === '>-' || valore === '|-') {
      const blocco: string[] = [];
      while (i + 1 < righe.length && /^\s+/.test(righe[i + 1]!)) blocco.push(righe[++i]!.trim());
      valore = blocco.join(valore.startsWith('>') ? ' ' : '\n');
    } else if (/^["'].*["']$/.test(valore)) valore = valore.slice(1, -1);
    out[r[1]!] = valore;
  }
  return { name: out.name, description: out.description, corpo: testo.slice(m[0].length) };
}
