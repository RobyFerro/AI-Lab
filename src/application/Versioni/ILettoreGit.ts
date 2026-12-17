export interface StatoRamo {
  readonly ramo: string;
  /** Commit non ancora inviati al remoto (0 se il ramo non ha un remoto). */
  readonly avanti: number;
  readonly indietro: number;
  readonly haRemoto: boolean;
}

export interface CopiaDiLavoro {
  readonly percorso: string;
  readonly ramo: string;
  readonly principale: boolean;
}

export interface ModificaFile {
  readonly percorso: string;
  /** null per i file nuovi non ancora tracciati o binari. */
  readonly aggiunte: number | null;
  readonly rimozioni: number | null;
  readonly nuovo: boolean;
}

/** Una copia di lavoro messa a confronto col ramo di base del progetto. */
export interface Confronto {
  readonly avantiBase: number;
  readonly dietroBase: number;
  /** Il suo ramo è già tutto dentro la base. */
  readonly unito: boolean;
  readonly commit: readonly { readonly hash: string; readonly titolo: string }[];
  readonly modifiche: readonly ModificaFile[];
  readonly ultimoCommit: string | null;
}

export interface ModificaStato extends ModificaFile {
  /** M modificato, A aggiunto, D cancellato, R rinominato, U non versionato. */
  readonly stato: 'M' | 'A' | 'D' | 'R' | 'U';
}

export interface CommitLog {
  readonly hash: string;
  readonly hashCorto: string;
  readonly titolo: string;
  readonly autore: string;
  readonly data: string;
  readonly riferimenti: readonly string[];
  readonly nonInviato: boolean;
  /** Gli hash dei genitori (due o più per un merge). */
  readonly genitori: readonly string[];
}

/** Letture Git con forma propria: le implementa infrastructure con la CLI git. */
export interface ILettoreGit {
  /** La radice della copia di lavoro che contiene la cartella. */
  radice(cartella: string): Promise<string | undefined>;
  modifiche(radice: string): Promise<ModificaStato[]>;
  /** Diff unificato rispetto a HEAD; per un file non versionato, il file intero come aggiunto. */
  diff(radice: string, percorso: string): Promise<string>;
  /** tutti: i commit di tutti i rami locali e remoti e dei tag, non solo quelli raggiungibili da HEAD. In ordine topologico. */
  cronologia(radice: string, limite: number, tutti?: boolean): Promise<CommitLog[]>;
  fileDelCommit(radice: string, hash: string): Promise<ModificaFile[]>;
  /** I file fuori dal versionamento che .worktreeinclude chiede di portare nei worktree nuovi; undefined se il file non c'è. */
  fileLocaliDaCopiare(repo: string): Promise<string[] | undefined>;
  statoRamo(cartella: string): Promise<StatoRamo | undefined>;
  copieDiLavoro(cartella: string): Promise<CopiaDiLavoro[]>;
  ramoBase(cartella: string): Promise<string | undefined>;
  /** I rami locali, in ordine alfabetico. */
  rami(cartella: string): Promise<string[]>;
  /** I rami che esistono anche sul remoto «origin» (dall'ultimo fetch), senza il prefisso. */
  ramiRemoti(cartella: string): Promise<string[]>;
  confronta(percorso: string, base: string | undefined): Promise<Confronto>;
}
