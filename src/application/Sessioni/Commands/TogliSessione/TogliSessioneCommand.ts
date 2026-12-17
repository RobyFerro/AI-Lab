import type { Command } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';

/** Toglie una sessione ferma dall'elenco di AI Lab. La conversazione dell'agente e i file non si toccano. */
export class TogliSessioneCommand implements Command<Result<void>> {
  static readonly tipo = 'Sessioni.TogliSessione';
  readonly tipo = TogliSessioneCommand.tipo;
  constructor(readonly idSessione: string) {}
}
