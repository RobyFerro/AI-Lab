import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { SessioniErrors } from '../../SessioniErrors';
import { vistaSessione, type SessioneVista } from '../../SessioneVista';
import { ArchiviaSessioneCommand } from './ArchiviaSessioneCommand';

export class ArchiviaSessioneHandler implements RequestHandler<ArchiviaSessioneCommand, Result<SessioneVista>> {
  constructor(private readonly p: Porte) {}

  async handle(c: ArchiviaSessioneCommand): Promise<Result<SessioneVista>> {
    const s = this.p.repositorySessioni.trova(c.idSessione);
    if (!s) return Result.failure(SessioniErrors.SessioneNonTrovata(c.idSessione));
    // Una sessione aperta si può archiviare: il processo continua, è solo l'elenco a non mostrarla.
    s.archivia(c.archiviata);
    this.p.repositorySessioni.salva(s);
    this.p.log.info(c.archiviata ? 'sessione archiviata' : 'sessione tolta dall archivio', { id: s.id });
    return Result.success(vistaSessione(s));
  }
}

export const definizione = definisciHandler(ArchiviaSessioneCommand.tipo, (p) => new ArchiviaSessioneHandler(p));
