import type { Query } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';
import type { ProgettoVista } from '../../ProgettoVista';

export class ElencoProgettiQuery implements Query<Result<ProgettoVista[]>> {
  static readonly tipo = 'Progetti.ElencoProgetti';
  readonly tipo = ElencoProgettiQuery.tipo;
}
