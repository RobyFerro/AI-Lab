import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { risolviCopia } from '../../BersaglioCopia';
import { ScaricaCommand } from './ScaricaCommand';

export class ScaricaHandler implements RequestHandler<ScaricaCommand, Result<void>> {
  constructor(private readonly p: Porte) {}

  async handle(c: ScaricaCommand): Promise<Result<void>> {
    const copia = await risolviCopia(this.p, c.bersaglio);
    if (!copia.ok) return Result.failure(copia.error);
    const r = await this.p.scrittoreGit.scarica(copia.value.radice);
    this.p.log.info('fetch', { sessione: copia.value.sessione?.id, riuscito: r.ok });
    return r;
  }
}

export const definizione = definisciHandler(ScaricaCommand.tipo, (p) => new ScaricaHandler(p));
