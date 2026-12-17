import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { vistaSessione, type SessioneVista } from '../../SessioneVista';
import { ElencoSessioniQuery } from './ElencoSessioniQuery';

export class ElencoSessioniHandler implements RequestHandler<ElencoSessioniQuery, Result<SessioneVista[]>> {
  constructor(private readonly p: Porte) {}

  async handle(): Promise<Result<SessioneVista[]>> {
    const elenco = this.p.repositorySessioni.elenco().map(vistaSessione);
    elenco.sort((a, b) => a.creataIl.localeCompare(b.creataIl));
    return Result.success(elenco);
  }
}

export const definizione = definisciHandler(ElencoSessioniQuery.tipo, (p) => new ElencoSessioniHandler(p));
