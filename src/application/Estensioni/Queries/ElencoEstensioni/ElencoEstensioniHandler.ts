import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { trovaEstensioni, vista, type EstensioneVista } from '../../Estensioni';
import { ElencoEstensioniQuery } from './ElencoEstensioniQuery';

export class ElencoEstensioniHandler implements RequestHandler<ElencoEstensioniQuery, Result<EstensioneVista[]>> {
  constructor(private readonly p: Porte) {}

  async handle(): Promise<Result<EstensioneVista[]>> {
    const scelte = this.p.repositoryEstensioni.scelte();
    return Result.success((await trovaEstensioni(this.p)).map((e) => vista(this.p, e, scelte)));
  }
}

export const definizione = definisciHandler(ElencoEstensioniQuery.tipo, (p) => new ElencoEstensioniHandler(p));
