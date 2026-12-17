export interface IIspettoreCartelle {
  /** Percorso assoluto e normalizzato, o undefined se non è una cartella esistente. */
  cartellaEsistente(percorso: string): string | undefined;
  eRepositoryGit(cartella: string): boolean;
  /** Il percorso porta a un file che esiste (non a una cartella). */
  fileEsistente(percorso: string): boolean;
  nomeCartella(cartella: string): string;
}
