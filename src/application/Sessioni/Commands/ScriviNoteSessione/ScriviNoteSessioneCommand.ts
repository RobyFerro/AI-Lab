import type { Command } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';

/** Salva le note in Markdown di una sessione; il testo vuoto le toglie. */
export class ScriviNoteSessioneCommand implements Command<Result<void>> {
  static readonly tipo = 'Sessioni.ScriviNoteSessione';
  readonly tipo = ScriviNoteSessioneCommand.tipo;
  constructor(readonly idSessione: string, readonly testo: string) {}
}
