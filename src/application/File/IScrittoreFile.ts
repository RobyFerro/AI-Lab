/** Scrittura di un file di testo già esistente sul disco. */
export interface IScrittoreFile {
  scrivi(percorso: string, testo: string): Promise<void>;
}
