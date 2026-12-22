import type { Result } from '../Common/Results/Result';

/** Le scritture Git che AI Lab fa per conto dell'utente, sempre dopo una sua conferma. */
export interface IScrittoreGit {
  /** base può essere un ramo remoto («origin/main»): il ramo nuovo non lo segue, così un push non finisce lì. */
  aggiungiWorktree(cartellaRepository: string, percorso: string, ramo: string, base: string | undefined): Promise<Result<void>>;
  /** Scarica dal remoto «origin» lo stato aggiornato di un ramo (git fetch), senza toccare i rami locali. */
  aggiornaDalRemoto(cartellaRepository: string, ramo: string): Promise<Result<void>>;
  /** forza: anche con modifiche non salvate (l'utente ha confermato di perderle). */
  rimuoviWorktree(cartellaRepository: string, percorso: string, forza: boolean): Promise<Result<void>>;
  /** Cancella un ramo locale, anche se non è unito. */
  eliminaRamo(cartellaRepository: string, ramo: string): Promise<Result<void>>;
  /** Mette nel commit solo i file indicati; correggi: sostituisce l'ultimo commit. */
  commit(radice: string, percorsi: readonly string[], messaggio: string, correggi: boolean): Promise<Result<string>>;
  push(radice: string): Promise<Result<void>>;
  /** git init col ramo main e un primo commit vuoto, così si possono creare subito i worktree. ok(false): repository creato ma senza primo commit (manca l'identità di git). */
  inizializza(cartella: string): Promise<Result<boolean>>;
  /** Porta nel ramo corrente i commit del suo ramo remoto, solo se è un avanti veloce (git pull --ff-only). */
  pull(radice: string): Promise<Result<void>>;
  /** Scarica dal remoto lo stato di tutti i rami (git fetch): i rami locali e i file non cambiano. */
  scarica(radice: string): Promise<Result<void>>;
  /** Porta la copia di lavoro su un altro ramo (git switch). daRemoto: il ramo esiste solo su «origin», se ne crea uno locale che lo segue.
   *  Le modifiche in sospeso restano; se il cambio le sovrascriverebbe Git rifiuta e non cambia nulla. */
  cambiaRamo(radice: string, ramo: string, daRemoto: boolean): Promise<Result<void>>;
  /** Riporta i file com'erano all'ultimo commit; i file non versionati si cancellano. Irreversibile. */
  ripristina(radice: string, percorsi: readonly string[]): Promise<Result<void>>;
}
