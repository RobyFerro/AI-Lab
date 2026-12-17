import type { Result } from '../Common/Results/Result';

/** Crea sul disco la cartella di un progetto nuovo (mai una che esiste già). */
export interface ICreatoreCartelle {
  /** Crea «nome» dentro «dove»; restituisce il percorso completo. */
  crea(dove: string, nome: string): Result<string>;
}
