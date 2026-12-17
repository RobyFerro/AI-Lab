import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { ProgettiErrors } from '../../../Progetti/ProgettiErrors';
import type { ConversazioneTrovata } from '../../ILettoreConversazioni';
import { conversazioniDelProgetto } from '../../ConversazioniDelProgetto';
import { ConversazioniEsterneQuery } from './ConversazioniEsterneQuery';

export class ConversazioniEsterneHandler implements RequestHandler<ConversazioniEsterneQuery, Result<ConversazioneTrovata[]>> {
  constructor(private readonly p: Porte) {}

  async handle(q: ConversazioniEsterneQuery): Promise<Result<ConversazioneTrovata[]>> {
    const progetto = this.p.repositoryProgetti.trova(q.idProgetto);
    if (!progetto) return Result.failure(ProgettiErrors.ProgettoNonTrovato(q.idProgetto));
    return Result.success(await conversazioniDelProgetto(this.p, progetto));
  }
}

export const definizione = definisciHandler(ConversazioniEsterneQuery.tipo, (p) => new ConversazioniEsterneHandler(p));
