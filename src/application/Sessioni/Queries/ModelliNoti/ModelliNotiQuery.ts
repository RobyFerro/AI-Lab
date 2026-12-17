import type { Query } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';

/** I modelli da proporre per ogni agente. */
export class ModelliNotiQuery implements Query<Result<Readonly<Record<string, readonly string[]>>>> {
  static readonly tipo = 'Sessioni.ModelliNoti';
  readonly tipo = ModelliNotiQuery.tipo;
}
