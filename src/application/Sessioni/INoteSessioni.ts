/** Le note in Markdown di ogni sessione: un file per sessione nei dati di AI Lab, fuori dai progetti. */
export interface INoteSessioni {
  /** Vuoto se la sessione non ha ancora note. */
  leggi(idSessione: string): string;
  /** Il testo vuoto toglie il file. */
  scrivi(idSessione: string, testo: string): void;
  togli(idSessione: string): void;
}
