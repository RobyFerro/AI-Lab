import { Sessione } from '../../../../domain/Sessioni/Aggregates/Sessione';
import { normalizzaNome } from '../../../../domain/Shared/Testo';
import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { ProgettiErrors } from '../../../Progetti/ProgettiErrors';
import { SessioniErrors } from '../../SessioniErrors';
import { vistaSessione, type SessioneVista } from '../../SessioneVista';
import { conversazioniDelProgetto } from '../../ConversazioniDelProgetto';
import { RiprendiConversazioneCommand } from './RiprendiConversazioneCommand';

export class RiprendiConversazioneHandler implements RequestHandler<RiprendiConversazioneCommand, Result<SessioneVista>> {
  constructor(private readonly p: Porte) {}

  async handle(c: RiprendiConversazioneCommand): Promise<Result<SessioneVista>> {
    const progetto = this.p.repositoryProgetti.trova(c.idProgetto);
    if (!progetto) return Result.failure(ProgettiErrors.ProgettoNonTrovato(c.idProgetto));
    const gia = this.p.repositorySessioni.elenco().find((s) => s.istantanea.idConversazione === c.idConversazione);
    if (gia) return Result.failure(SessioniErrors.ConversazioneGiaInAde(gia.istantanea.nome));
    const nome = normalizzaNome(c.nome);
    if (!nome) return Result.failure(SessioniErrors.NomeNonValido());
    // Si accetta solo una conversazione che sta davvero in una cartella del progetto: la cartella la dice il registro, non chi chiama.
    const trovata = (await conversazioniDelProgetto(this.p, progetto)).find((x) => x.id === c.idConversazione);
    if (!trovata) return Result.failure(SessioniErrors.ConversazioneNonTrovata());
    const cartella = this.p.ispettoreCartelle.cartellaEsistente(trovata.cartella);
    if (!cartella) return Result.failure(SessioniErrors.CartellaSparita(trovata.cartella));
    const sessione = Sessione.daConversazione({
      id: this.p.generatoreId.nuovo(), idProgetto: progetto.id, nome, agente: 'claude', cartella,
      idConversazione: trovata.id, modello: '', argomenti: '', creataIl: trovata.inizio ?? this.p.orologio.adesso(),
    }, trovata.ultimo ?? undefined);
    this.p.repositorySessioni.salva(sessione);
    this.p.log.info('conversazione esterna portata in AI Lab', { id: sessione.id, progetto: progetto.id });
    return Result.success(vistaSessione(sessione));
  }
}

export const definizione = definisciHandler(RiprendiConversazioneCommand.tipo, (p) => new RiprendiConversazioneHandler(p));
