import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { SessioniErrors } from '../../SessioniErrors';
import { TogliSessioneCommand } from './TogliSessioneCommand';

export class TogliSessioneHandler implements RequestHandler<TogliSessioneCommand, Result<void>> {
  constructor(private readonly p: Porte) {}

  async handle(c: TogliSessioneCommand): Promise<Result<void>> {
    const s = this.p.repositorySessioni.trova(c.idSessione);
    if (!s) return Result.failure(SessioniErrors.SessioneNonTrovata(c.idSessione));
    if (this.p.avviatoreAgenti.eVivo(s.id)) return Result.failure(SessioniErrors.SessioneViva(s.istantanea.nome));
    this.p.repositorySessioni.rimuovi(s.id);
    this.p.noteSessioni.togli(s.id);
    this.p.margine.dimentica(s.id);
    // Eliminata vuol dire eliminata: la sua conversazione non deve ricomparire fra quelle trovate sul disco.
    if (s.istantanea.agente === 'claude' && s.istantanea.giaAvviata) this.p.repositoryConversazioniNascoste.nascondi(s.istantanea.idConversazione, this.p.orologio.adesso());
    this.p.log.info('sessione tolta', { id: s.id, progetto: s.istantanea.idProgetto });
    return Result.success(undefined);
  }
}

export const definizione = definisciHandler(TogliSessioneCommand.tipo, (p) => new TogliSessioneHandler(p));
