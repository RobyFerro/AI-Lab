import type { Command } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';
import type { BersaglioCopia } from '../../BersaglioCopia';

/** git pull --ff-only nella copia di lavoro della sessione: mai un merge, mai un rebase. */
export class AggiornaCopiaCommand implements Command<Result<void>> {
  static readonly tipo = 'Versioni.AggiornaCopia';
  readonly tipo = AggiornaCopiaCommand.tipo;
  constructor(readonly bersaglio: BersaglioCopia) {}
}
