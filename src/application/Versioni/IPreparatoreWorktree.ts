import type { Result } from '../Common/Results/Result';

/** Prepara un worktree appena nato: i file locali che Git non porta, poi il comando scelto nel progetto. */
export interface IPreparatoreWorktree {
  /** Copia i file (relativi al repository) nella stessa posizione del worktree; restituisce quanti ne ha copiati. */
  copia(repo: string, worktree: string, file: readonly string[]): Promise<number>;
  /** Esegue il comando nella cartella del worktree; fallisce se esce con un codice diverso da 0 o supera il tempo. */
  esegui(cartella: string, comando: string): Promise<Result<void>>;
}
