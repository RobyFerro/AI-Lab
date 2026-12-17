import type { Preferenze } from '../../../../domain/Preferenze/Policies/Preferenze';
import type { Query } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';

export class PreferenzeQuery implements Query<Result<Preferenze>> {
  static readonly tipo = 'Preferenze.Leggi';
  readonly tipo = PreferenzeQuery.tipo;
}
