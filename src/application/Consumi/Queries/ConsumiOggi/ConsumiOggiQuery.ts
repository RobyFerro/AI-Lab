import type { Query } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';

export interface ConsumiOggiVista {
  /** Token (ingresso + uscita + scrittura in cache) di oggi, sommati su tutte le sessioni con un registro leggibile. */
  readonly token: number;
  /** Quante sessioni hanno contribuito: le altre (Codex, shell) non sono contate. */
  readonly sessioni: number;
}

export class ConsumiOggiQuery implements Query<Result<ConsumiOggiVista>> {
  static readonly tipo = 'Consumi.Oggi';
  readonly tipo = ConsumiOggiQuery.tipo;
  constructor(readonly giorno: string) {}
}
