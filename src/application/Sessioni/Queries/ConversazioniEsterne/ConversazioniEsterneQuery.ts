import type { Query } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';
import type { ConversazioneTrovata } from '../../ILettoreConversazioni';

/** Le conversazioni di Claude Code nelle cartelle del progetto (principale e worktree) che AI Lab non ha ancora. */
export class ConversazioniEsterneQuery implements Query<Result<ConversazioneTrovata[]>> {
  static readonly tipo = 'Sessioni.ConversazioniEsterne';
  readonly tipo = ConversazioniEsterneQuery.tipo;
  constructor(readonly idProgetto: string) {}
}
