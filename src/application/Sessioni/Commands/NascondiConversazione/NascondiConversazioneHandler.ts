import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { ProgettiErrors } from '../../../Progetti/ProgettiErrors';
import { SessioniErrors } from '../../SessioniErrors';
import { conversazioniDelProgetto } from '../../ConversazioniDelProgetto';
import { NascondiConversazioneCommand } from './NascondiConversazioneCommand';

export class NascondiConversazioneHandler implements RequestHandler<NascondiConversazioneCommand, Result<void>> {
  constructor(private readonly p: Porte) {}

  async handle(c: NascondiConversazioneCommand): Promise<Result<void>> {
    const progetto = this.p.repositoryProgetti.trova(c.idProgetto);
    if (!progetto) return Result.failure(ProgettiErrors.ProgettoNonTrovato(c.idProgetto));
    const gia = this.p.repositorySessioni.elenco().find((s) => s.istantanea.idConversazione === c.idConversazione);
    if (gia) return Result.failure(SessioniErrors.ConversazioneGiaInAde(gia.istantanea.nome));
    if (!(await conversazioniDelProgetto(this.p, progetto)).some((x) => x.id === c.idConversazione)) return Result.failure(SessioniErrors.ConversazioneNonTrovata());
    this.p.repositoryConversazioniNascoste.nascondi(c.idConversazione, this.p.orologio.adesso());
    this.p.log.info('conversazione eliminata da AI Lab', { progetto: progetto.id });
    return Result.success(undefined);
  }
}

export const definizione = definisciHandler(NascondiConversazioneCommand.tipo, (p) => new NascondiConversazioneHandler(p));
