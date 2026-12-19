import type { PezzoModificaDto } from '../presentation/contracts/api';
import type { Pezzo, RigaColorata } from './evidenzia';

// Come la chat disegna una modifica a un file: le righe coi loro numeri, le parole cambiate dentro una riga, i colori del codice.
// Qui solo i conti, senza interfaccia: si provano da soli.

/** Un tratto di una riga: dal carattere d'inizio a quello di fine, escluso. */
export type Tratto = readonly [number, number];

export interface RigaModifica {
  readonly segno: ' ' | '+' | '-';
  readonly testo: string;
  /** Il numero della riga nel file: quello di prima per una riga tolta, quello di dopo per le altre; zero se non si conosce. */
  readonly numero: number;
  /** Dove sta la riga nel testo del suo lato: il vecchio per le tolte, il nuovo per le altre. */
  readonly indice: number;
  /** I tratti cambiati dentro la riga, quando ha una compagna dall'altro lato. */
  readonly tratti: readonly Tratto[];
}
export interface PezzoInRighe {
  readonly righe: readonly RigaModifica[];
  /** Il pezzo com'era e com'è, per colorarne il codice: ogni lato a sé, perché una riga tolta non confonda la lingua di quelle dopo. */
  readonly vecchio: string;
  readonly nuovo: string;
  readonly premessa: string;
}

const PAROLE = /[\p{L}\p{N}_]+|\s+|[^\p{L}\p{N}_\s]/gu;
const MAX_PAROLE = 400;
/** Oltre questa parte di riga cambiata, mettere in evidenza le parole non aiuta: la riga è un'altra. */
const SOGLIA_CAMBIO = 0.4;

/** Le parole cambiate fra una riga tolta e quella che la sostituisce; undefined se sono uguali o troppo diverse. */
export function trattiCambiati(prima: string, dopo: string): { prima: Tratto[]; dopo: Tratto[] } | undefined {
  if (prima === dopo) return undefined;
  const a = prima.match(PAROLE) ?? [], b = dopo.match(PAROLE) ?? [];
  if (!a.length || !b.length || a.length > MAX_PAROLE || b.length > MAX_PAROLE) return undefined;
  const larga = b.length + 1;
  const lunghe = new Uint16Array((a.length + 1) * larga);
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) lunghe[i * larga + j] = a[i] === b[j] ? lunghe[(i + 1) * larga + j + 1]! + 1 : Math.max(lunghe[(i + 1) * larga + j]!, lunghe[i * larga + j + 1]!);
  const tolti: [number, number][] = [], messi: [number, number][] = [];
  // Tratti che si toccano diventano uno solo.
  const segna = (lista: [number, number][], da: number, lungo: number) => { const ultimo = lista.at(-1); if (ultimo && ultimo[1] === da) ultimo[1] = da + lungo; else lista.push([da, da + lungo]); };
  let i = 0, j = 0, pa = 0, pb = 0, cambiati = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) { pa += a[i]!.length; pb += b[j]!.length; i++; j++; }
    else if (j >= b.length || (i < a.length && lunghe[(i + 1) * larga + j]! >= lunghe[i * larga + j + 1]!)) { segna(tolti, pa, a[i]!.length); cambiati += a[i]!.length; pa += a[i]!.length; i++; }
    else { segna(messi, pb, b[j]!.length); cambiati += b[j]!.length; pb += b[j]!.length; j++; }
  }
  return cambiati / (prima.length + dopo.length) > SOGLIA_CAMBIO ? undefined : { prima: tolti, dopo: messi };
}

/** Un pezzo di modifica riga per riga: segno, numero nel file, e le parole cambiate dove a tante righe tolte ne seguono altrettante aggiunte. */
export function inRighe(p: PezzoModificaDto): PezzoInRighe {
  const numerato = p.daPrima > 0 || p.daDopo > 0;
  let nPrima = p.daPrima, nDopo = p.daDopo;
  const vecchio: string[] = [], nuovo: string[] = [];
  const righe: RigaModifica[] = p.righe.map((r) => {
    const testo = r.slice(1);
    if (r.startsWith('-')) { vecchio.push(testo); return { segno: '-', testo, numero: numerato ? nPrima++ : 0, indice: vecchio.length - 1, tratti: [] }; }
    const segno = r.startsWith('+') ? '+' : ' ';
    nuovo.push(testo);
    if (segno === ' ') { vecchio.push(testo); nPrima++; }
    return { segno, testo, numero: numerato ? nDopo++ : 0, indice: nuovo.length - 1, tratti: [] };
  });
  for (let i = 0; i < righe.length;) {
    if (righe[i]!.segno !== '-') { i++; continue; }
    let j = i; while (j < righe.length && righe[j]!.segno === '-') j++;
    let k = j; while (k < righe.length && righe[k]!.segno === '+') k++;
    if (j - i === k - j) for (let x = 0; x < j - i; x++) {
      const t = trattiCambiati(righe[i + x]!.testo, righe[j + x]!.testo);
      if (t) { righe[i + x] = { ...righe[i + x]!, tratti: t.prima }; righe[j + x] = { ...righe[j + x]!, tratti: t.dopo }; }
    }
    i = k;
  }
  return { righe, vecchio: vecchio.join('\n'), nuovo: nuovo.join('\n'), premessa: p.premessa };
}

export type Colora = (testo: string, percorso: string) => Promise<RigaColorata[] | undefined>;

/**
 * I colori di ogni riga di un pezzo: il lato nuovo (righe rimaste e aggiunte) e quello vecchio (rimaste e tolte) si colorano ciascuno per conto suo.
 * La premessa (l'apertura del blocco in cui il pezzo cade) si colora con loro e poi si scarta.
 */
export async function coloriDelPezzo(p: PezzoInRighe, file: string, colora: Colora): Promise<(RigaColorata | undefined)[]> {
  const testa = p.premessa ? p.premessa + '\n' : '';
  const salta = testa ? testa.split('\n').length - 1 : 0;
  const [nuovo, vecchio] = await Promise.all([
    colora(testa + p.nuovo, file),
    p.righe.some((r) => r.segno === '-') ? colora(testa + p.vecchio, file) : Promise.resolve(undefined),
  ]);
  return p.righe.map((r) => (r.segno === '-' ? vecchio : nuovo)?.[r.indice + salta]);
}

export interface PezzoForte extends Pezzo { readonly forte?: boolean }

/** I pezzi colorati di una riga, spezzati dove comincia e finisce un tratto cambiato. Se i colori non sono di questo testo, la riga resta com'è. */
export function conTratti(colorata: RigaColorata | undefined, testo: string, tratti: readonly Tratto[]): PezzoForte[] {
  const base: readonly Pezzo[] = colorata && colorata.map((p) => p.testo).join('') === testo ? colorata : testo ? [{ testo }] : [];
  if (!tratti.length) return [...base];
  const fuori: PezzoForte[] = [];
  let da = 0;
  for (const p of base) {
    const fine = da + p.testo.length;
    while (da < fine) {
      const t = tratti.find(([, a]) => a > da);
      const forte = !!t && t[0] <= da;
      const a = Math.min(fine, forte ? t[1] : t ? t[0] : fine);
      fuori.push({ ...p, testo: testo.slice(da, a), ...(forte ? { forte: true } : {}) });
      da = a;
    }
  }
  return fuori;
}

/** Un testo intero (un file scritto) come un pezzo solo di righe che restano, numerate da uno. */
export function comeRighe(testo: string): PezzoModificaDto {
  const righe = testo.replace(/\r\n/g, '\n').split('\n');
  if (righe.length > 1 && righe.at(-1) === '') righe.pop();
  return { daPrima: 1, daDopo: 1, righe: righe.map((r) => ' ' + r), premessa: '' };
}
