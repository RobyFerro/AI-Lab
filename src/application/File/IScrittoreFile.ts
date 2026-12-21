/** Scrittura di file di testo sul disco. */
export interface IScrittoreFile {
  /** Riscrive un file che esiste già. */
  scrivi(percorso: string, testo: string): Promise<void>;
  /** Crea un file nuovo (e le cartelle che mancano); false se esiste già, che resta com'era. */
  crea(percorso: string, testo: string): Promise<boolean>;
  /** Toglie un file; se non c'è, non fa nulla. */
  elimina(percorso: string): Promise<void>;
}
