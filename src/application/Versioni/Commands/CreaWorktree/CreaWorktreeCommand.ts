import type { TestoCodificato } from '../../../../domain/Shared/TestoCodificato';
import type { Command } from '../../../Common/Cqrs/Request';
import type { AppError } from '../../../Common/Errors/AppError';
import type { Result } from '../../../Common/Results/Result';

export interface WorktreeCreato {
  readonly percorso: string;
  readonly ramo: string;
  /** Quanti file locali (.worktreeinclude) sono stati copiati. */
  readonly copiati: number;
  /** Se il comando di preparazione del progetto non è riuscito: il worktree c'è lo stesso. */
  readonly avvisoPreparazione?: AppError;
  /** Se si voleva partire dal ramo aggiornato dal remoto ma il fetch non è riuscito: si è partiti dal ramo locale. */
  readonly avvisoRemoto?: TestoCodificato;
}

export class CreaWorktreeCommand implements Command<Result<WorktreeCreato>> {
  static readonly tipo = 'Versioni.CreaWorktree';
  readonly tipo = CreaWorktreeCommand.tipo;
  /**
   * ramo vuoto: «ade/<nome>». partiDa vuoto: il ramo di base del progetto.
   * comando undefined: quello di preparazione del progetto; stringa vuota: nessuno.
   * daRemoto: prima scarica il ramo di partenza da «origin» e parte da lì.
   */
  constructor(
    readonly idProgetto: string,
    readonly nome: string,
    readonly ramo: string,
    readonly partiDa = '',
    readonly copiaLocali = true,
    readonly comando: string | undefined = undefined,
    readonly daRemoto = false,
  ) {}
}
