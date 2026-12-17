import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { RiapriSessioniCommand } from './RiapriSessioniCommand';

/** All'avvio di AI Lab: le sessioni che risultavano vive diventano «da riprendere» o «chiusa». Restituisce quante ne ha cambiate. */
export class RiapriSessioniHandler implements RequestHandler<RiapriSessioniCommand, Result<number>> {
  constructor(private readonly p: Porte) {}

  async handle(): Promise<Result<number>> {
    let cambiate = 0;
    for (const s of this.p.repositorySessioni.elenco()) {
      if (s.riapri(this.p.orologio.adesso())) { this.p.repositorySessioni.salva(s); cambiate++; }
    }
    return Result.success(cambiate);
  }
}

export const definizione = definisciHandler(RiapriSessioniCommand.tipo, (p) => new RiapriSessioniHandler(p));
