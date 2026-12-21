import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { controllaCartella, riavviaEstensioni, trovaEstensioni, vista, type EstensioneVista } from '../../Estensioni';
import { EstensioniErrors } from '../../EstensioniErrors';
import { CaricaEstensioneCommand } from './CaricaEstensioneCommand';

export class CaricaEstensioneHandler implements RequestHandler<CaricaEstensioneCommand, Result<EstensioneVista>> {
  constructor(private readonly p: Porte) {}

  async handle(c: CaricaEstensioneCommand): Promise<Result<EstensioneVista>> {
    const cartella = c.cartella.trim();
    if (!cartella || !(await this.p.lettoreEstensioni.cartellaEsistente(cartella))) return Result.failure(EstensioniErrors.CartellaInesistente(cartella));
    const e = await controllaCartella(this.p, cartella, 'sviluppo');
    if (e.problema || !e.manifesto) return Result.failure(e.problema ?? EstensioniErrors.ManifestoAssente(cartella));
    const id = e.manifesto.id;
    const gia = (await trovaEstensioni(this.p)).find((x) => x.manifesto?.id === id && !x.problema);
    if (gia) return Result.failure(EstensioniErrors.GiaPresente(id, gia.cartella));
    this.p.repositoryEstensioni.aggiungiSviluppo(cartella, this.p.orologio.adesso());
    await riavviaEstensioni(this.p);
    return Result.success(vista(this.p, e, this.p.repositoryEstensioni.scelte()));
  }
}

export const definizione = definisciHandler(CaricaEstensioneCommand.tipo, (p) => new CaricaEstensioneHandler(p));
