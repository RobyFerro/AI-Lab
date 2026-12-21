import type { Query } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';

export interface VoceNota {
  /** Il nome del file, nella cartella delle note. */
  readonly nome: string;
  /** La prima riga con del testo; vuoto se la nota è vuota. */
  readonly titolo: string;
}

/** Le note di un progetto, in ordine di titolo. Nessuna nota (o nessuna cartella) è un elenco vuoto. */
export class ElencoNoteQuery implements Query<Result<VoceNota[]>> {
  static readonly tipo = 'Note.Elenco';
  readonly tipo = ElencoNoteQuery.tipo;
  constructor(readonly idProgetto: string) {}
}
