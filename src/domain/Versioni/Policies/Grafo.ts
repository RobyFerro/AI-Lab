/** Il disegno del grafo dei commit, riga per riga: in che colonna sta il nodo e quali tratti passano.
 *  I commit arrivano dal più recente al più vecchio, in ordine topologico (git log --topo-order). */
export interface Tratto {
  /** Colonna in alto (per la metà superiore) o al centro (per la metà inferiore). */
  readonly da: number;
  /** Colonna al centro (metà superiore) o in basso (metà inferiore). */
  readonly a: number;
}

export interface RigaGrafo {
  readonly colonna: number;
  /** Dalla cima della riga al suo centro. */
  readonly sopra: readonly Tratto[];
  /** Dal centro della riga al fondo. */
  readonly sotto: readonly Tratto[];
  /** Quante colonne servono fin qui (per la larghezza del disegno). */
  readonly larghezza: number;
}

export function disegnaGrafo(commit: readonly { readonly hash: string; readonly genitori: readonly string[] }[]): RigaGrafo[] {
  // corsie[j]: il commit che la corsia j aspetta di incontrare più in basso.
  let corsie: (string | null)[] = [];
  const righe: RigaGrafo[] = [];
  for (const c of commit) {
    let colonna = corsie.indexOf(c.hash);
    if (colonna < 0) { colonna = corsie.indexOf(null); if (colonna < 0) { colonna = corsie.length; corsie.push(null); } }
    const sopra: Tratto[] = [];
    corsie.forEach((h, j) => { if (h === null) return; sopra.push({ da: j, a: h === c.hash ? colonna : j }); });
    // Le corsie che aspettavano questo commit si chiudono qui; la sua prende il primo genitore.
    corsie = corsie.map((h) => (h === c.hash ? null : h));
    const [primo, ...altri] = c.genitori;
    corsie[colonna] = primo ?? null;
    const daQui = new Set<number>(primo ? [colonna] : []);
    for (const g of altri) {
      let j = corsie.indexOf(g);
      if (j < 0) { j = corsie.indexOf(null); if (j < 0) { j = corsie.length; corsie.push(null); } corsie[j] = g; }
      daQui.add(j);
    }
    const sotto: Tratto[] = [];
    corsie.forEach((h, j) => { if (h === null) return; sotto.push(daQui.has(j) ? { da: colonna, a: j } : { da: j, a: j }); });
    while (corsie.length && corsie[corsie.length - 1] === null) corsie.pop();
    const larghezza = Math.max(colonna + 1, ...sopra.map((t) => Math.max(t.da, t.a) + 1), ...sotto.map((t) => Math.max(t.da, t.a) + 1));
    righe.push({ colonna, sopra, sotto, larghezza });
  }
  return righe;
}
