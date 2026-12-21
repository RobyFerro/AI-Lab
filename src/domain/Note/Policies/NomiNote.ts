/** Le note di progetto: file Markdown in una cartella del progetto, che vanno in commit con il resto. */
export const CARTELLA_NOTE = '.ailab/note';
export const TITOLO_NOTA_MAX = 120;
/** Un byte in più e la nota non si salva: oltre si legge solo l'inizio, e salvarla ne perderebbe la coda. */
export const NOTA_MAX_BYTE = 2 * 1024 * 1024;

const RISERVATI = /^(con|prn|aux|nul|com\d|lpt\d)$/i;

/** Un nome di nota valido: un file .md, senza cartelle, che Windows accetta e che non è nascosto. */
export function eNomeNota(nome: string): boolean {
  if (nome.length < 4 || nome.length > 104 || !/\.md$/i.test(nome)) return false;
  const base = nome.slice(0, -3);
  return /^[^\\/:*?"<>|\u0000-\u001f]+$/.test(base) && !base.startsWith('.') && base.trim() === base && !/\.$/.test(base) && !RISERVATI.test(base);
}

/** Il nome del file di una nota nuova, dal titolo: minuscole senza accenti, trattini al posto del resto. */
export function nomeDaTitolo(titolo: string): string {
  const s = titolo.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '');
  return (s && !RISERVATI.test(s) ? s : 'nota') + '.md';
}

/** Lo stesso nome con un numero, per non toccare una nota che esiste già: «riunione-2.md». */
export function nomeConNumero(nome: string, n: number): string { return nome.replace(/\.md$/i, `-${n}.md`); }

/** Il titolo di una nota: la prima riga con del testo, senza i # del titolo Markdown. */
export function titoloDaTesto(testo: string): string {
  for (const r of testo.split(/\r?\n/, 40)) { const t = r.replace(/^\s{0,3}#{1,6}\s+/, '').replace(/\s+#+\s*$/, '').trim(); if (t) return t.slice(0, TITOLO_NOTA_MAX); }
  return '';
}

/** Un titolo per una nota nuova: una riga sola, non vuota, non troppo lunga. */
export function eTitoloNota(titolo: string): boolean { const t = titolo.trim(); return t.length > 0 && t.length <= TITOLO_NOTA_MAX && !/[\r\n]/.test(t); }

/** Immagini incorporate (data: o blob:) gonfiano il file e il repository, e blob: non vale fuori dall'editor: le note le rifiutano. */
export function haImmaginiIncorporate(testo: string): boolean { return /\]\(\s*<?\s*(data|blob):/i.test(testo) || /\bsrc\s*=\s*["']?\s*(data|blob):/i.test(testo); }

/** Quanti byte occupa il testo in UTF-8, come sul disco. */
export function byteUtf8(testo: string): number {
  let n = 0;
  for (const c of testo) { const k = c.codePointAt(0)!; n += k < 0x80 ? 1 : k < 0x800 ? 2 : k < 0x10000 ? 3 : 4; }
  return n;
}
