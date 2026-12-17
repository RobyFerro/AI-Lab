import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { vistaAmbiente } from '../../VistaAmbiente';
import type { AmbienteVista } from '../../LivelloAmbiente';
import { AmbienteLivelloQuery } from './AmbienteLivelloQuery';

export class AmbienteLivelloHandler implements RequestHandler<AmbienteLivelloQuery, Result<AmbienteVista>> {
  constructor(private readonly p: Porte) {}
  async handle(q: AmbienteLivelloQuery): Promise<Result<AmbienteVista>> {
    return vistaAmbiente(this.p, q.livello);
  }
}

export const definizione = definisciHandler(AmbienteLivelloQuery.tipo, (p) => new AmbienteLivelloHandler(p));
