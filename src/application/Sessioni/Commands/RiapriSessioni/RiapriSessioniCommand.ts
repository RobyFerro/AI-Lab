import type { Command } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';
export class RiapriSessioniCommand implements Command<Result<number>> {
  static readonly tipo = 'Sessioni.RiapriSessioni';
  readonly tipo = RiapriSessioniCommand.tipo;
  constructor() {}
}
