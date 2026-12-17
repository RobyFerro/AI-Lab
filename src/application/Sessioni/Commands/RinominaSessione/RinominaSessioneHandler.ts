import { normalizzaNome } from '../../../../domain/Shared/Testo';
import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { SessioniErrors } from '../../SessioniErrors';
import { vistaSessione, type SessioneVista } from '../../SessioneVista';
import { RinominaSessioneCommand } from './RinominaSessioneCommand';

export class RinominaSessioneHandler implements RequestHandler<RinominaSessioneCommand, Result<SessioneVista>> {
  constructor(private readonly p: Porte) {}

  async handle(c: RinominaSessioneCommand): Promise<Result<SessioneVista>> {
    const s = this.p.repositorySessioni.trova(c.idSessione);
    if (!s) return Result.failure(SessioniErrors.SessioneNonTrovata(c.idSessione));
    const nome = normalizzaNome(c.nome);
    if (!nome) return Result.failure(SessioniErrors.NomeNonValido());
    s.rinomina(nome);
    this.p.repositorySessioni.salva(s);
    this.p.log.info('sessione rinominata', { id: s.id });
    return Result.success(vistaSessione(s));
  }
}

export const definizione = definisciHandler(RinominaSessioneCommand.tipo, (p) => new RinominaSessioneHandler(p));
