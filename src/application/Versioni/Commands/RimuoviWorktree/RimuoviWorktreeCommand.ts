import type { Command } from '../../../Common/Cqrs/Request';
import type { AppError } from '../../../Common/Errors/AppError';
import type { Result } from '../../../Common/Results/Result';

export interface EsitoRimozione {
  /** Il ramo andava eliminato ma non è stato possibile: il worktree è comunque rimosso. La presentation ne fa un testo. */
  readonly motivoRamo?: AppError;
}

export class RimuoviWorktreeCommand implements Command<Result<EsitoRimozione>> {
  static readonly tipo = 'Versioni.RimuoviWorktree';
  readonly tipo = RimuoviWorktreeCommand.tipo;
  /** perdiModifiche: l'utente ha visto i file non salvati e accetta di perderli. eliminaRamo: cancella anche il ramo del worktree. */
  constructor(readonly idProgetto: string, readonly percorso: string, readonly perdiModifiche = false, readonly eliminaRamo = false) {}
}
