import type { Query } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';
import type { BersaglioCopia } from '../../../Versioni/BersaglioCopia';

export interface ContenutoVista {
  readonly percorso: string;
  readonly testo: string;
  readonly binario: boolean;
  readonly troppoGrande: boolean;
  /** La cartella da cui parte il percorso (per risolvere link e immagini relativi). */
  readonly cartella: string;
  /** Firma della versione letta (data di modifica e dimensione): il salvataggio la rimanda per accorgersi dei cambi sul disco. */
  readonly versione: string;
  /** Diff unificato rispetto all'ultimo commit; vuoto se il file non è cambiato o la cartella non ha Git. */
  readonly diff: string;
  readonly righeAggiunte: readonly number[];
  readonly righeModificate: readonly number[];
  readonly aggiunte: number;
  readonly rimozioni: number;
}

export class ContenutoFileQuery implements Query<Result<ContenutoVista>> {
  static readonly tipo = 'File.Contenuto';
  readonly tipo = ContenutoFileQuery.tipo;
  /** percorso: relativo alla cartella della sessione (o alla copia indicata), o alla radice della copia di lavoro se dallaRadice. */
  constructor(readonly bersaglio: BersaglioCopia, readonly percorso: string, readonly dallaRadice = false) {}
}
