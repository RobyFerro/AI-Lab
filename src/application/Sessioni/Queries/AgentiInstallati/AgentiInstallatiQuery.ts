import type { Query } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';
import type { AgentiTrovati } from '../../IRilevatoreAgenti';

export class AgentiInstallatiQuery implements Query<Result<AgentiTrovati>> {
  static readonly tipo = 'Sessioni.AgentiInstallati';
  readonly tipo = AgentiInstallatiQuery.tipo;
}
