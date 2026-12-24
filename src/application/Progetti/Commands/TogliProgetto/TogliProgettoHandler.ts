import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { ProgettiErrors } from '../../ProgettiErrors';
import { TogliProgettoCommand } from './TogliProgettoCommand';

export class TogliProgettoHandler implements RequestHandler<TogliProgettoCommand, Result<void>> {
  constructor(private readonly p: Porte) {}

  async handle(c: TogliProgettoCommand): Promise<Result<void>> {
    const progetto = this.p.repositoryProgetti.trova(c.idProgetto);
    if (!progetto) return Result.failure(ProgettiErrors.ProgettoNonTrovato(c.idProgetto));
    const sessioni = this.p.repositorySessioni.elenco().filter((s) => s.istantanea.idProgetto === progetto.id);
    const vive = sessioni.filter((s) => this.p.avviatoreAgenti.eVivo(s.id));
    if (vive.length) return Result.failure(ProgettiErrors.SessioniVive(progetto.nome, vive.length));
    // Con il progetto se ne vanno le sue sessioni, e con loro le chat a margine.
    this.p.repositoryProgetti.rimuovi(progetto.id);
    for (const s of sessioni) this.p.margine.dimentica(s.id);
    this.p.log.info('progetto tolto', { id: progetto.id });
    return Result.success(undefined);
  }
}

export const definizione = definisciHandler(TogliProgettoCommand.tipo, (p) => new TogliProgettoHandler(p));
