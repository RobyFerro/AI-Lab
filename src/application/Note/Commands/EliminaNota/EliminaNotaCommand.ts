import type { Command } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';

/** Toglie una nota dal disco. Se era in commit, Git la mostra come file eliminato, e da lì si può ancora recuperare. */
export class EliminaNotaCommand implements Command<Result<void>> {
  static readonly tipo = 'Note.Elimina';
  readonly tipo = EliminaNotaCommand.tipo;
  constructor(readonly idProgetto: string, readonly nome: string) {}
}
