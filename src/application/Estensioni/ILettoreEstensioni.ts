/** Il package.json di una cartella: il JSON letto, oppure perché non si legge. */
export type LetturaManifesto = { readonly json: unknown } | { readonly errore: string };

/** Le estensioni sul disco. */
export interface ILettoreEstensioni {
  /** Le sottocartelle della cartella delle estensioni installate. */
  cartelleInstallate(): Promise<readonly string[]>;
  cartellaEsistente(cartella: string): Promise<boolean>;
  /** undefined: nella cartella non c'è un package.json. */
  leggiManifesto(cartella: string): Promise<LetturaManifesto | undefined>;
  fileEsistente(percorso: string): Promise<boolean>;
  /** Il percorso del file principale, dentro la cartella dell'estensione. */
  percorsoPrincipale(cartella: string, principale: string): string;
}
