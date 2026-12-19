import type { DettaglioStrumento, PezzoModifica } from '../../../application/Sessioni/IChat';

// Le modifiche ai file come le mostra la chat: pezzi con le righe tolte e aggiunte, quelle attorno e i numeri di riga, come nella CLI.
// A lavoro fatto li dà Claude Code col risultato (structuredPatch); prima, quando chiede il permesso, si calcolano dal file com'è adesso.

/** Oltre queste righe una modifica si mostra tagliata: una voce della chat non deve portarsi dietro un file intero. */
export const MAX_RIGHE_MODIFICA = 400;
const MAX_RIGA = 600;
/** Di un file scritto per intero si tiene l'inizio, entro queste dimensioni. */
const MAX_TESTO_FILE = 20_000;
const CONTESTO = 3;
/** Oltre queste dimensioni il confronto riga per riga costa troppo: il tratto cambiato si dà tutto per tolto e riaggiunto. */
const MAX_CELLE = 1_000_000;
/** Quante righe si risale per trovare lo <script> o lo <style> che contiene un pezzo. */
const MAX_RISALITA = 3_000;

type Oggetto = Record<string, unknown>;
const oggetto = (v: unknown): Oggetto => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Oggetto) : {});
const testo = (v: unknown) => (typeof v === 'string' ? v : '');
const senzaRitorni = (t: string) => t.replace(/\r\n/g, '\n');
const corta = (r: string) => (r.length > MAX_RIGA ? r.slice(0, MAX_RIGA) + '…' : r);
/** Le righe di un testo; l'a capo finale non fa una riga in più. */
function righeDi(t: string): string[] {
  const r = senzaRitorni(t).split('\n');
  if (r.at(-1) === '') r.pop();
  return r;
}

export interface Modifica { readonly pezzi: PezzoModifica[]; readonly aggiunte: number; readonly tolte: number; readonly altre: number }
const NESSUNA: Modifica = { pezzi: [], aggiunte: 0, tolte: 0, altre: 0 };

/** Tiene le prime righe e conta le altre: aggiunte e tolte si contano su tutta la modifica. */
function entro(pezzi: readonly PezzoModifica[]): Modifica {
  let aggiunte = 0, tolte = 0, messe = 0, altre = 0;
  const fuori: PezzoModifica[] = [];
  for (const p of pezzi) {
    for (const r of p.righe) { if (r.startsWith('+')) aggiunte++; else if (r.startsWith('-')) tolte++; }
    const spazio = MAX_RIGHE_MODIFICA - messe;
    if (spazio <= 0) { altre += p.righe.length; continue; }
    const righe = p.righe.slice(0, spazio).map(corta);
    messe += righe.length;
    altre += p.righe.length - righe.length;
    fuori.push({ ...p, righe });
  }
  return { pezzi: fuori, aggiunte, tolte, altre };
}

/** Un file scritto per intero: se ne tiene l'inizio, e si dice quante righe ha davvero. */
export function fileScritto(file: string, contenuto: string, nuovo: boolean): DettaglioStrumento {
  const tutte = righeDi(contenuto);
  const tenute: string[] = [];
  let caratteri = 0;
  for (const r of tutte) {
    const c = corta(r);
    if (tenute.length >= MAX_RIGHE_MODIFICA || caratteri + c.length > MAX_TESTO_FILE) break;
    tenute.push(c);
    caratteri += c.length + 1;
  }
  return { tipo: 'file', file, testo: tenute.join('\n'), nuovo, righe: tutte.length };
}

const E_MARCATURA = /\.(svelte|vue|html?|astro)$/i;
/**
 * In un file di marcatura il codice sta dentro <script> e <style>: un pezzo preso lì in mezzo, da solo, verrebbe colorato come testo.
 * Si risale fino al blocco che lo contiene e se ne tiene l'apertura.
 */
function premessaDi(righe: readonly string[], prima: number, file: string): string {
  if (!E_MARCATURA.test(file)) return '';
  for (let i = Math.min(prima, righe.length) - 1, fine = Math.max(0, prima - MAX_RISALITA); i >= fine; i--) {
    const r = righe[i] ?? '';
    const tutte = [...r.matchAll(/<(\/?)(script|style)\b[^>]*>/gi)];
    const ultima = tutte.at(-1);
    if (ultima) return ultima[1] ? '' : ultima[0];
  }
  return '';
}

/** I pezzi come li dà Claude Code col risultato di una modifica. originale: il file com'era, solo per sapere in che blocco cade ogni pezzo. */
export function modificaDaPatch(patch: unknown, originale: unknown, file: string): Modifica {
  const righeOriginali = typeof originale === 'string' && E_MARCATURA.test(file) ? senzaRitorni(originale).split('\n') : undefined;
  const pezzi: PezzoModifica[] = [];
  for (const x of Array.isArray(patch) ? patch : []) {
    const o = oggetto(x);
    const daPrima = Number(o['oldStart']), daDopo = Number(o['newStart']);
    if (!Array.isArray(o['lines']) || !Number.isInteger(daPrima) || !Number.isInteger(daDopo) || daPrima < 0 || daDopo < 0) continue;
    // Restano le righe col loro segno; «\ No newline at end of file» non è una riga del file.
    const righe = o['lines'].filter((r): r is string => typeof r === 'string' && !r.startsWith('\\')).map((r) => (r === '' ? ' ' : r.replace(/\r$/, ''))).filter((r) => /^[ +-]/.test(r));
    if (righe.length) pezzi.push({ daPrima, daDopo, righe, premessa: righeOriginali ? premessaDi(righeOriginali, daPrima - 1, file) : '' });
  }
  return entro(pezzi);
}

/** Per ogni riga dei due testi, se resta (spazio), se è tolta (-) o aggiunta (+), nell'ordine in cui si leggono. */
function confronta(a: readonly string[], b: readonly string[]): string[] {
  let testa = 0;
  while (testa < a.length && testa < b.length && a[testa] === b[testa]) testa++;
  let coda = 0;
  while (coda < a.length - testa && coda < b.length - testa && a[a.length - 1 - coda] === b[b.length - 1 - coda]) coda++;
  const A = a.slice(testa, a.length - coda), B = b.slice(testa, b.length - coda);
  const mezzo: string[] = [];
  if (A.length * B.length > MAX_CELLE || A.length > 65_000 || B.length > 65_000) {
    for (const r of A) mezzo.push('-' + r);
    for (const r of B) mezzo.push('+' + r);
  } else {
    // La sottosequenza comune più lunga, dal fondo: lunghe[i][j] è quanto hanno in comune A da i e B da j.
    const larga = B.length + 1;
    const lunghe = new Uint16Array((A.length + 1) * larga);
    for (let i = A.length - 1; i >= 0; i--) for (let j = B.length - 1; j >= 0; j--) lunghe[i * larga + j] = A[i] === B[j] ? lunghe[(i + 1) * larga + j + 1]! + 1 : Math.max(lunghe[(i + 1) * larga + j]!, lunghe[i * larga + j + 1]!);
    let i = 0, j = 0;
    while (i < A.length && j < B.length) {
      if (A[i] === B[j]) { mezzo.push(' ' + A[i]); i++; j++; }
      else if (lunghe[(i + 1) * larga + j]! >= lunghe[i * larga + j + 1]!) mezzo.push('-' + A[i++]);
      else mezzo.push('+' + B[j++]);
    }
    while (i < A.length) mezzo.push('-' + A[i++]);
    while (j < B.length) mezzo.push('+' + B[j++]);
  }
  return [...a.slice(0, testa).map((r) => ' ' + r), ...mezzo, ...a.slice(a.length - coda).map((r) => ' ' + r)];
}

/**
 * La modifica che porta un testo in un altro, a pezzi con le righe attorno.
 * numerata: i due testi sono il file intero, e le righe hanno il loro numero; altrimenti sono solo il tratto cambiato, e si mostra tutto.
 */
export function modificaDaTesti(prima: string, dopo: string, file: string, numerata = true): Modifica {
  const a = righeDi(prima), b = righeDi(dopo);
  const segni = confronta(a, b);
  if (!segni.some((r) => r[0] !== ' ')) return NESSUNA;
  if (!numerata) return entro([{ daPrima: 0, daDopo: 0, righe: segni, premessa: '' }]);
  const pezzi: PezzoModifica[] = [];
  // Si tengono le righe cambiate e CONTESTO righe attorno; due cambi vicini stanno nello stesso pezzo.
  const tieni = new Uint8Array(segni.length);
  segni.forEach((r, i) => { if (r[0] !== ' ') for (let k = Math.max(0, i - CONTESTO); k <= Math.min(segni.length - 1, i + CONTESTO); k++) tieni[k] = 1; });
  let rigaPrima = 1, rigaDopo = 1, aperto: { daPrima: number; daDopo: number; righe: string[] } | undefined;
  segni.forEach((r, i) => {
    if (tieni[i]) { aperto ??= { daPrima: rigaPrima, daDopo: rigaDopo, righe: [] }; aperto.righe.push(r); }
    else if (aperto) { pezzi.push({ ...aperto, premessa: premessaDi(a, aperto.daPrima - 1, file) }); aperto = undefined; }
    if (r[0] !== '+') rigaPrima++;
    if (r[0] !== '-') rigaDopo++;
  });
  if (aperto) pezzi.push({ ...aperto, premessa: premessaDi(a, aperto.daPrima - 1, file) });
  return entro(pezzi);
}

/** Il file come diventerebbe con ciò che lo strumento chiede; undefined se la richiesta non si applica al file com'è (il testo da cambiare non c'è, o c'è più volte). */
export function dopoLaModifica(contenuto: string, strumento: string, input: Oggetto): string | undefined {
  if (strumento === 'Write') return typeof input['content'] === 'string' ? senzaRitorni(input['content']) : undefined;
  const cambi = strumento === 'Edit' ? [input] : Array.isArray(input['edits']) ? input['edits'].map(oggetto) : [];
  if (!cambi.length) return undefined;
  let t = contenuto;
  for (const c of cambi) {
    const da = senzaRitorni(testo(c['old_string'])), a = senzaRitorni(testo(c['new_string']));
    const i = da ? t.indexOf(da) : -1;
    if (i < 0) return undefined;
    if (c['replace_all'] === true) t = t.split(da).join(a);
    else if (t.indexOf(da, i + 1) >= 0) return undefined;
    else t = t.slice(0, i) + a + t.slice(i + da.length);
  }
  return t;
}

/**
 * Ciò che una modifica chiesta farebbe al file, visto dentro il file: coi numeri di riga e le righe attorno.
 * contenuto: il file com'è adesso, undefined se non c'è. Restituisce undefined se non c'è nulla di meglio da mostrare di ciò che si sa già.
 */
export function dettaglioSulFile(strumento: string, input: Oggetto, contenuto: string | undefined): DettaglioStrumento | undefined {
  const file = testo(input['file_path']);
  if (!file) return undefined;
  if (contenuto === undefined) return strumento === 'Write' && typeof input['content'] === 'string' ? fileScritto(file, input['content'], true) : undefined;
  const prima = senzaRitorni(contenuto);
  const dopo = dopoLaModifica(prima, strumento, input);
  if (dopo === undefined) return undefined;
  const m = modificaDaTesti(prima, dopo, file);
  return m.pezzi.length ? { tipo: 'modifica', file, ...m } : undefined;
}
