import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { preferenzeCorrenti } from '../../../Preferenze/PreferenzeCorrenti';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { SessioniErrors } from '../../SessioniErrors';
import { vistaSessione } from '../../SessioneVista';
import { RegistraEventoAgenteCommand } from './RegistraEventoAgenteCommand';

/** Un evento dell'agente (hook, uscita del processo) aggiorna lo stato e, se cambia, avvisa l'interfaccia. */
export class RegistraEventoAgenteHandler implements RequestHandler<RegistraEventoAgenteCommand, Result<void>> {
  constructor(private readonly p: Porte) {}

  async handle(c: RegistraEventoAgenteCommand): Promise<Result<void>> {
    const sessione = this.p.repositorySessioni.trova(c.idSessione);
    if (!sessione) return Result.failure(SessioniErrors.SessioneNonTrovata(c.idSessione));
    if (sessione.applica(c.evento, this.p.orologio.adesso())) {
      this.p.repositorySessioni.salva(sessione);
      this.p.avvisiInterfaccia.sessioneCambiata(vistaSessione(sessione), preferenzeCorrenti(this.p).notifiche);
    }
    return Result.success(undefined);
  }
}

export const definizione = definisciHandler(RegistraEventoAgenteCommand.tipo, (p) => new RegistraEventoAgenteHandler(p));
