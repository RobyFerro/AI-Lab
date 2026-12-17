import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { SessioniErrors } from '../../SessioniErrors';
import { InterrompiSessioneCommand } from './InterrompiSessioneCommand';

/** Ferma il processo. Il nuovo stato arriva con l'evento di uscita. */
export class InterrompiSessioneHandler implements RequestHandler<InterrompiSessioneCommand, Result<void>> {
  constructor(private readonly p: Porte) {}

  async handle(c: InterrompiSessioneCommand): Promise<Result<void>> {
    if (!this.p.repositorySessioni.trova(c.idSessione)) return Result.failure(SessioniErrors.SessioneNonTrovata(c.idSessione));
    this.p.avviatoreAgenti.interrompi(c.idSessione);
    this.p.log.info('sessione interrotta', { id: c.idSessione });
    return Result.success(undefined);
  }
}

export const definizione = definisciHandler(InterrompiSessioneCommand.tipo, (p) => new InterrompiSessioneHandler(p));
