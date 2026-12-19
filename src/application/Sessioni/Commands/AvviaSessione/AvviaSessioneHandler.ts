import { agenteRiportaStato } from '../../../../domain/Shared/Agente';
import { preferenzeCorrenti, programmaScelto } from '../../../Preferenze/PreferenzeCorrenti';
import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { SessioniErrors } from '../../SessioniErrors';
import { ambienteDellaSessione } from '../../../Ambiente/LivelloAmbiente';
import { vistaSessione, type SessioneVista } from '../../SessioneVista';
import { AvviaSessioneCommand } from './AvviaSessioneCommand';

/** Avvia il processo; se la conversazione è riprendibile la riprende. Già vivo: non fa nulla.
 *  Se l'agente non conserva più la conversazione, rifiuta (SES_007) finché non si chiede di ripartire da capo. */
export class AvviaSessioneHandler implements RequestHandler<AvviaSessioneCommand, Result<SessioneVista>> {
  constructor(private readonly p: Porte) {}

  async handle(c: AvviaSessioneCommand): Promise<Result<SessioneVista>> {
    const sessione = this.p.repositorySessioni.trova(c.idSessione);
    if (!sessione) return Result.failure(SessioniErrors.SessioneNonTrovata(c.idSessione));
    if (this.p.avviatoreAgenti.eVivo(sessione.id)) return Result.success(vistaSessione(sessione));

    if (!this.p.ispettoreCartelle.cartellaEsistente(sessione.istantanea.cartella)) return Result.failure(SessioniErrors.CartellaSparita(sessione.istantanea.cartella));
    if (c.daCapo) sessione.ricomincia(this.p.generatoreId.nuovo());
    else if (sessione.riprendibile) {
      const esiste = await this.p.lettoreConsumi.esisteConversazione(sessione.agente, sessione.istantanea.idConversazione);
      if (esiste === false) return Result.failure(SessioniErrors.ConversazioneNonDisponibile(sessione.istantanea.nome));
    }
    const preferenze = preferenzeCorrenti(this.p);
    const programma = programmaScelto(this.p, preferenze, sessione.agente);
    // Le opzioni di Claude dei tre livelli valgono solo per Claude Code.
    const ambiente = sessione.agente === 'claude' ? ambienteDellaSessione(this.p, sessione) : {};
    // L'interfaccia si sceglie a ogni avvio dalle preferenze: una sessione aperta resta com'è finché non riparte.
    const interfaccia = sessione.agente === 'claude' ? preferenze.interfacciaClaude : 'terminale';
    const avvio = this.p.avviatoreAgenti.avvia(sessione, { riprendi: sessione.riprendibile, colonne: c.colonne, righe: c.righe, interfaccia, ...(programma ? { programma } : {}), ...(Object.keys(ambiente).length ? { ambiente } : {}) });
    if (!avvio.ok) return Result.failure(avvio.error);

    sessione.segnaAvviata(agenteRiportaStato(sessione.agente), this.p.orologio.adesso(), avvio.value.inAttesa, interfaccia);
    this.p.repositorySessioni.salva(sessione);
    const vista = vistaSessione(sessione);
    this.p.avvisiInterfaccia.sessioneCambiata(vista, preferenze.notifiche);
    this.p.log.info('sessione avviata', { id: sessione.id, stato: sessione.stato });
    return Result.success(vista);
  }
}

export const definizione = definisciHandler(AvviaSessioneCommand.tipo, (p) => new AvviaSessioneHandler(p));
