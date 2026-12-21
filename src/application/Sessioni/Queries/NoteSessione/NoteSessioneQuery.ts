import type { Query } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';

/** Le note in Markdown di una sessione (vuote se non ce ne sono). */
export class NoteSessioneQuery implements Query<Result<string>> {
  static readonly tipo = 'Sessioni.NoteSessione';
  readonly tipo = NoteSessioneQuery.tipo;
  constructor(readonly idSessione: string) {}
}
