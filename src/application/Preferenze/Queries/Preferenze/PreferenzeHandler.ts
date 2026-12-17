import type { Preferenze } from '../../../../domain/Preferenze/Policies/Preferenze';
import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { preferenzeCorrenti } from '../../PreferenzeCorrenti';
import { PreferenzeQuery } from './PreferenzeQuery';

export class PreferenzeHandler implements RequestHandler<PreferenzeQuery, Result<Preferenze>> {
  constructor(private readonly p: Porte) {}
  async handle(): Promise<Result<Preferenze>> {
    return Result.success(preferenzeCorrenti(this.p));
  }
}

export const definizione = definisciHandler(PreferenzeQuery.tipo, (p) => new PreferenzeHandler(p));
