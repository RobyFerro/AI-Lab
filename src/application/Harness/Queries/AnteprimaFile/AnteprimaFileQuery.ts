import type { Query } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';

export class AnteprimaFileQuery implements Query<Result<string>> {
  static readonly tipo = 'Harness.AnteprimaFile';
  readonly tipo = AnteprimaFileQuery.tipo;
  constructor(readonly idProgetto: string, readonly agente: string, readonly percorso: string) {}
}
