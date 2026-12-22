import type { Query } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';
import type { ProgettoVista } from '../../ProgettoVista';

export interface ImpostazioniVista {
  readonly progetto: ProgettoVista;
  readonly ramoBase: string | null;
  /** Dove nascono i worktree creati da AI Lab. */
  readonly cartellaWorktree: string;
  /** I file locali (fuori dal repository) che finiscono in ogni worktree nuovo: quelli di .worktreeinclude che esistono. */
  readonly fileDaCopiare: readonly string[];
  readonly haWorktreeInclude: boolean;
  /** I rami locali: da dove può partire un worktree nuovo. */
  readonly rami: readonly string[];
  /** Quelli fra i rami che esistono anche su «origin»: si può partire dal loro stato aggiornato. */
  readonly ramiRemoti: readonly string[];
  /** I rami di «origin» che non hanno ancora un ramo locale. */
  readonly soloRemoti: readonly string[];
}

export class ImpostazioniProgettoQuery implements Query<Result<ImpostazioniVista>> {
  static readonly tipo = 'Progetti.Impostazioni';
  readonly tipo = ImpostazioniProgettoQuery.tipo;
  constructor(readonly idProgetto: string) {}
}
