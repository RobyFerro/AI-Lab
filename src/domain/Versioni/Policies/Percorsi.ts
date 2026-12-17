/** Un percorso relativo che resta dentro la cartella: niente «..», niente percorsi assoluti. */
export function eRelativoSicuro(percorso: string): boolean {
  if (!percorso || /^[a-zA-Z]:|^[\\/]/.test(percorso)) return false;
  return !percorso.split(/[\\/]/).some((p) => p === '..');
}

/** Il messaggio di un commit: almeno una riga non vuota, al massimo 5000 caratteri. */
export function normalizzaMessaggio(messaggio: string): string | undefined {
  const m = messaggio.replace(/\r\n/g, '\n').trim();
  return m && m.length <= 5000 ? m : undefined;
}

/** Le righe aggiunte o cambiate nel file nuovo, lette dagli «@@ -a,b +c,d @@» di un diff unificato. */
export function righeCambiate(diff: string): { aggiunte: number[]; modificate: number[] } {
  const aggiunte: number[] = [];
  const modificate: number[] = [];
  let nuova = 0;
  let tolteDiFila = 0;
  for (const r of diff.split('\n')) {
    const h = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(r);
    if (h) { nuova = Number(h[1]); tolteDiFila = 0; continue; }
    if (!nuova) continue;
    if (r.startsWith('+') && !r.startsWith('+++')) { (tolteDiFila > 0 ? modificate : aggiunte).push(nuova); if (tolteDiFila > 0) tolteDiFila--; nuova++; }
    else if (r.startsWith('-') && !r.startsWith('---')) tolteDiFila++;
    else { tolteDiFila = 0; nuova++; }
  }
  return { aggiunte, modificate };
}
