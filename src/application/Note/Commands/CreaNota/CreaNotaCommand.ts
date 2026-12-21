import type { Command } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';

/** Una nota nuova col suo titolo; il nome del file viene dal titolo. */
export class CreaNotaCommand implements Command<Result<{ nome: string }>> {
  static readonly tipo = 'Note.Crea';
  readonly tipo = CreaNotaCommand.tipo;
  constructor(readonly idProgetto: string, readonly titolo: string) {}
}
