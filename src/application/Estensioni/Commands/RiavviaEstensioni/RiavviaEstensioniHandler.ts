import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { riavviaEstensioni } from '../../Estensioni';
import { RiavviaEstensioniCommand } from './RiavviaEstensioniCommand';

export class RiavviaEstensioniHandler implements RequestHandler<RiavviaEstensioniCommand, Result<void>> {
  constructor(private readonly p: Porte) {}

  async handle(): Promise<Result<void>> {
    await riavviaEstensioni(this.p);
    return Result.success(undefined);
  }
}

export const definizione = definisciHandler(RiavviaEstensioniCommand.tipo, (p) => new RiavviaEstensioniHandler(p));
