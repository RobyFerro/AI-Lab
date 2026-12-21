import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { riavviaEstensioni, trovaEstensioni } from '../../Estensioni';
import { EstensioniErrors } from '../../EstensioniErrors';
import { TogliEstensioneCommand } from './TogliEstensioneCommand';

export class TogliEstensioneHandler implements RequestHandler<TogliEstensioneCommand, Result<void>> {
  constructor(private readonly p: Porte) {}

  async handle(c: TogliEstensioneCommand): Promise<Result<void>> {
    const e = (await trovaEstensioni(this.p)).find((x) => x.cartella === c.cartella);
    if (!e) return Result.failure(EstensioniErrors.NonTrovata(c.cartella));
    if (e.origine !== 'sviluppo') return Result.failure(EstensioniErrors.NonTogliibile(e.manifesto?.nomeVisibile ?? c.cartella));
    this.p.repositoryEstensioni.togliSviluppo(c.cartella);
    // Se nessun'altra cartella porta lo stesso id, le scelte dell'utente su di lei non servono più.
    const id = e.manifesto?.id;
    if (id && !(await trovaEstensioni(this.p)).some((x) => x.manifesto?.id === id)) this.p.repositoryEstensioni.dimentica(id);
    await riavviaEstensioni(this.p);
    return Result.success(undefined);
  }
}

export const definizione = definisciHandler(TogliEstensioneCommand.tipo, (p) => new TogliEstensioneHandler(p));
