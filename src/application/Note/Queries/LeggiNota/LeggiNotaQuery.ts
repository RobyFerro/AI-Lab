import type { Query } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';

export interface Nota {
  readonly testo: string;
  /** Data di modifica e dimensione: il salvataggio la confronta con il disco. */
  readonly versione: string;
}

/** Il testo di una nota, per modificarla. */
export class LeggiNotaQuery implements Query<Result<Nota>> {
  static readonly tipo = 'Note.Leggi';
  readonly tipo = LeggiNotaQuery.tipo;
  constructor(readonly idProgetto: string, readonly nome: string) {}
}
