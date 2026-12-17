import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { vistaProgetto, type ProgettoVista } from '../../ProgettoVista';
import { ElencoProgettiQuery } from './ElencoProgettiQuery';

export class ElencoProgettiHandler implements RequestHandler<ElencoProgettiQuery, Result<ProgettoVista[]>> {
  constructor(private readonly p: Porte) {}

  async handle(): Promise<Result<ProgettoVista[]>> {
    const elenco = this.p.repositoryProgetti.elenco().map(vistaProgetto);
    elenco.sort((a, b) => a.nome.localeCompare(b.nome, 'it'));
    return Result.success(elenco);
  }
}

export const definizione = definisciHandler(ElencoProgettiQuery.tipo, (p) => new ElencoProgettiHandler(p));
