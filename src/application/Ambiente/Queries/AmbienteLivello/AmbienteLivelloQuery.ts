import type { Query } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';
import type { AmbienteVista, LivelloAmbiente } from '../../LivelloAmbiente';

/** Le opzioni di Claude di un livello, con il catalogo e ciò che arriva dai livelli sopra. */
export class AmbienteLivelloQuery implements Query<Result<AmbienteVista>> {
  static readonly tipo = 'Ambiente.Livello';
  readonly tipo = AmbienteLivelloQuery.tipo;
  constructor(readonly livello: LivelloAmbiente) {}
}
