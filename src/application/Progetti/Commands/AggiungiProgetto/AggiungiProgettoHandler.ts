import { Progetto } from '../../../../domain/Progetti/Aggregates/Progetto';
import { normalizzaNome } from '../../../../domain/Shared/Testo';
import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { ProgettiErrors } from '../../ProgettiErrors';
import { vistaProgetto, type ProgettoVista } from '../../ProgettoVista';
import { AggiungiProgettoCommand } from './AggiungiProgettoCommand';

export class AggiungiProgettoHandler implements RequestHandler<AggiungiProgettoCommand, Result<ProgettoVista>> {
  constructor(private readonly p: Porte) {}

  async handle(c: AggiungiProgettoCommand): Promise<Result<ProgettoVista>> {
    const cartella = this.p.ispettoreCartelle.cartellaEsistente(c.cartella);
    if (!cartella) return Result.failure(ProgettiErrors.CartellaInesistente(c.cartella));

    const esistente = this.p.repositoryProgetti.trovaPerCartella(cartella);
    if (esistente) return Result.failure(ProgettiErrors.CartellaGiaAggiunta(esistente.nome));

    const nome = normalizzaNome(c.nome.trim() === '' ? this.p.ispettoreCartelle.nomeCartella(cartella) : c.nome);
    if (!nome) return Result.failure(ProgettiErrors.NomeNonValido());

    const progetto = Progetto.nuovo(this.p.generatoreId.nuovo(), nome, cartella, this.p.ispettoreCartelle.eRepositoryGit(cartella), this.p.orologio.adesso());
    this.p.repositoryProgetti.salva(progetto);
    this.p.log.info('progetto aggiunto', { id: progetto.id, cartella });
    return Result.success(vistaProgetto(progetto));
  }
}

export const definizione = definisciHandler(AggiungiProgettoCommand.tipo, (p) => new AggiungiProgettoHandler(p));
