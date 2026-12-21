import { normalizzaModello } from '../../../../domain/Progetti/Policies/Impostazioni';
import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { preferenzeCorrenti } from '../../../Preferenze/PreferenzeCorrenti';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { SessioniErrors } from '../../SessioniErrors';
import { vistaSessione } from '../../SessioneVista';
import { AllineaSessioneCommand } from './AllineaSessioneCommand';

/** La forma degli id di conversazione di Claude Code: con quello si compone il nome del suo registro. */
const ID_CONVERSAZIONE = /^[A-Za-z0-9_-]{1,120}$/;

export class AllineaSessioneHandler implements RequestHandler<AllineaSessioneCommand, Result<void>> {
  constructor(private readonly p: Porte) {}

  async handle(c: AllineaSessioneCommand): Promise<Result<void>> {
    const s = this.p.repositorySessioni.trova(c.idSessione);
    if (!s) return Result.failure(SessioniErrors.SessioneNonTrovata(c.idSessione));
    // Solo Claude Code ha una conversazione da riprendere e un modello che si cambia a sessione aperta.
    if (s.agente !== 'claude') return Result.success(undefined);
    const prima = s.istantanea;
    const id = c.cambio.idConversazione;
    // Una conversazione già di un'altra sessione non si prende: due sessioni la riprenderebbero insieme.
    if (id !== undefined && ID_CONVERSAZIONE.test(id) && !this.p.repositorySessioni.elenco().some((x) => x.id !== s.id && x.istantanea.idConversazione === id)) s.continuaIn(id);
    const modello = c.cambio.modello === undefined ? undefined : normalizzaModello(c.cambio.modello);
    if (modello !== undefined) s.usaModello(modello);
    if (c.cambio.messaggio !== undefined) s.nominaDalMessaggio(c.cambio.messaggio);
    if (s.istantanea === prima) return Result.success(undefined);
    this.p.repositorySessioni.salva(s);
    this.p.log.info('sessione allineata all’agente', { id: s.id, conversazione: s.istantanea.idConversazione !== prima.idConversazione, modello: s.istantanea.modello !== prima.modello, nome: s.istantanea.nome !== prima.nome });
    this.p.avvisiInterfaccia.sessioneCambiata(vistaSessione(s), preferenzeCorrenti(this.p).notifiche);
    return Result.success(undefined);
  }
}

export const definizione = definisciHandler(AllineaSessioneCommand.tipo, (p) => new AllineaSessioneHandler(p));
