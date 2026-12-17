import type { Query } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';

export interface ConsumiSessioneVista {
  readonly token: number;
  readonly durata: number;
  readonly contesto: number;
  readonly finestra: number;
}

export interface ConsumiProgettoVista {
  readonly oggi: { readonly token: number; readonly cacheLetta: number; readonly durata: number };
  /** Per sessione, solo quelle con un registro leggibile. */
  readonly sessioni: Readonly<Record<string, ConsumiSessioneVista>>;
}

export class ConsumiProgettoQuery implements Query<Result<ConsumiProgettoVista>> {
  static readonly tipo = 'Consumi.Progetto';
  readonly tipo = ConsumiProgettoQuery.tipo;
  constructor(readonly idProgetto: string, readonly giorno: string) {}
}
