import type { Query } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';
import type { BersaglioCopia } from '../../BersaglioCopia';

export interface RamiVista {
  /** Vuoto se HEAD è staccato. */
  readonly corrente: string;
  /** occupato: il nome dell'altra copia di lavoro che ha già quel ramo (Git non lo permette due volte). */
  readonly locali: readonly { readonly nome: string; readonly occupato: string | null }[];
  /** I rami di «origin» che non hanno ancora un ramo locale. */
  readonly soloRemoti: readonly string[];
}

export class RamiQuery implements Query<Result<RamiVista>> {
  static readonly tipo = 'Versioni.Rami';
  readonly tipo = RamiQuery.tipo;
  constructor(readonly bersaglio: BersaglioCopia) {}
}
