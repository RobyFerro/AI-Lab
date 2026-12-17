export interface VoceCartella { readonly nome: string; readonly cartella: boolean }

export interface TestoFile {
  readonly testo: string;
  readonly binario: boolean;
  readonly troppoGrande: boolean;
  /** Il file non è UTF-8 valido (es. Windows-1252): mostrarlo va bene, salvarlo ne rovinerebbe i caratteri. */
  readonly nonUtf8: boolean;
  /** Data di modifica e dimensione: cambia quando qualcuno riscrive il file. */
  readonly versione: string;
}

/** Lettura di file e cartelle sul disco, sempre in sola lettura. */
export interface ILettoreFile {
  elenca(cartella: string): Promise<VoceCartella[]>;
  leggi(percorso: string, massimoByte: number): Promise<TestoFile | undefined>;
}
