import type { Query } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';
import type { SessioneVista } from '../../SessioneVista';
export class ElencoSessioniQuery implements Query<Result<SessioneVista[]>> {
  static readonly tipo = 'Sessioni.ElencoSessioni';
  readonly tipo = ElencoSessioniQuery.tipo;
  constructor() {}
}
