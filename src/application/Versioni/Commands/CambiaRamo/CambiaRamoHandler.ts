import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { risolviCopia } from '../../BersaglioCopia';
import { VersioniErrors } from '../../VersioniErrors';
import { CambiaRamoCommand } from './CambiaRamoCommand';

export class CambiaRamoHandler implements RequestHandler<CambiaRamoCommand, Result<void>> {
  constructor(private readonly p: Porte) {}

  async handle(c: CambiaRamoCommand): Promise<Result<void>> {
    const copia = await risolviCopia(this.p, c.bersaglio);
    if (!copia.ok) return Result.failure(copia.error);
    const { radice, sessione } = copia.value;
    // Vale solo un ramo che esiste: così il testo ricevuto non può mai diventare un'opzione di git.
    const [locali, remoti] = await Promise.all([this.p.lettoreGit.rami(radice), this.p.lettoreGit.ramiRemoti(radice)]);
    const locale = locali.includes(c.ramo);
    if (!locale && !remoti.includes(c.ramo)) return Result.failure(VersioniErrors.RamoNonTrovato(c.ramo));
    const r = await this.p.scrittoreGit.cambiaRamo(radice, c.ramo, !locale);
    this.p.log.info('cambio ramo', { sessione: sessione?.id, ramo: c.ramo, daRemoto: !locale, riuscito: r.ok });
    return r;
  }
}

export const definizione = definisciHandler(CambiaRamoCommand.tipo, (p) => new CambiaRamoHandler(p));
