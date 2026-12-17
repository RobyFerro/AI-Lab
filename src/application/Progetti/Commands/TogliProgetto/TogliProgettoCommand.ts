import type { Command } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';

/** AI Lab dimentica il progetto e le sue sessioni salvate; cartella, worktree e conversazioni restano dove sono. */
export class TogliProgettoCommand implements Command<Result<void>> {
  static readonly tipo = 'Progetti.Togli';
  readonly tipo = TogliProgettoCommand.tipo;
  constructor(readonly idProgetto: string) {}
}
