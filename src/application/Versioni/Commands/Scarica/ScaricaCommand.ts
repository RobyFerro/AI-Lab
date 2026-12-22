import type { Command } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';
import type { BersaglioCopia } from '../../BersaglioCopia';

/** git fetch: aggiorna ciò che si sa del remoto; rami locali e file non cambiano. */
export class ScaricaCommand implements Command<Result<void>> {
  static readonly tipo = 'Versioni.Scarica';
  readonly tipo = ScaricaCommand.tipo;
  constructor(readonly bersaglio: BersaglioCopia) {}
}
