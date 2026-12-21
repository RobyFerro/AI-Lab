import type { Query } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';
import type { EstensioneVista } from '../../Estensioni';

export class ElencoEstensioniQuery implements Query<Result<EstensioneVista[]>> {
  static readonly tipo = 'Estensioni.Elenco';
  readonly tipo = ElencoEstensioniQuery.tipo;
}
