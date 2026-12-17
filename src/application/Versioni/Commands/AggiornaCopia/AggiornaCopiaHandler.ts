import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { risolviCopia } from '../../BersaglioCopia';
import { AggiornaCopiaCommand } from './AggiornaCopiaCommand';

export class AggiornaCopiaHandler implements RequestHandler<AggiornaCopiaCommand, Result<void>> {
  constructor(private readonly p: Porte) {}

  async handle(c: AggiornaCopiaCommand): Promise<Result<void>> {
    const copia = await risolviCopia(this.p, c.bersaglio);
    if (!copia.ok) return Result.failure(copia.error);
    const r = await this.p.scrittoreGit.pull(copia.value.radice);
    this.p.log.info('pull', { sessione: copia.value.sessione?.id, riuscito: r.ok });
    return r;
  }
}

export const definizione = definisciHandler(AggiornaCopiaCommand.tipo, (p) => new AggiornaCopiaHandler(p));
