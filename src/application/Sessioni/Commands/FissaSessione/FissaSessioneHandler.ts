import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { SessioniErrors } from '../../SessioniErrors';
import { vistaSessione, type SessioneVista } from '../../SessioneVista';
import { FissaSessioneCommand } from './FissaSessioneCommand';

export class FissaSessioneHandler implements RequestHandler<FissaSessioneCommand, Result<SessioneVista>> {
  constructor(private readonly p: Porte) {}

  async handle(c: FissaSessioneCommand): Promise<Result<SessioneVista>> {
    const s = this.p.repositorySessioni.trova(c.idSessione);
    if (!s) return Result.failure(SessioniErrors.SessioneNonTrovata(c.idSessione));
    s.fissa(c.fissata);
    this.p.repositorySessioni.salva(s);
    return Result.success(vistaSessione(s));
  }
}

export const definizione = definisciHandler(FissaSessioneCommand.tipo, (p) => new FissaSessioneHandler(p));
