import { SCELTA_INIZIALE } from '../../../../domain/Estensioni/Repositories/IRepositoryEstensioni';
import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { riavviaEstensioni, trovaEstensioni } from '../../Estensioni';
import { EstensioniErrors } from '../../EstensioniErrors';
import { ImpostaEstensioneCommand } from './ImpostaEstensioneCommand';

export class ImpostaEstensioneHandler implements RequestHandler<ImpostaEstensioneCommand, Result<void>> {
  constructor(private readonly p: Porte) {}

  async handle(c: ImpostaEstensioneCommand): Promise<Result<void>> {
    if (!(await trovaEstensioni(this.p)).some((e) => e.manifesto?.id === c.id)) return Result.failure(EstensioniErrors.NonTrovata(c.id));
    const prima = this.p.repositoryEstensioni.scelte().get(c.id) ?? SCELTA_INIZIALE;
    this.p.repositoryEstensioni.imposta(c.id, { accesa: c.accesa ?? prima.accesa, fidata: c.fidata ?? prima.fidata });
    await riavviaEstensioni(this.p);
    return Result.success(undefined);
  }
}

export const definizione = definisciHandler(ImpostaEstensioneCommand.tipo, (p) => new ImpostaEstensioneHandler(p));
