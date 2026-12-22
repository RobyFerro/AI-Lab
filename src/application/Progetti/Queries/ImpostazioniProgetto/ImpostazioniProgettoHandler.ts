import { cartellaWorktree } from '../../../../domain/Versioni/Policies/Worktree';
import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { ProgettiErrors } from '../../ProgettiErrors';
import { vistaProgetto } from '../../ProgettoVista';
import { ImpostazioniProgettoQuery, type ImpostazioniVista } from './ImpostazioniProgettoQuery';

export class ImpostazioniProgettoHandler implements RequestHandler<ImpostazioniProgettoQuery, Result<ImpostazioniVista>> {
  constructor(private readonly p: Porte) {}

  async handle(q: ImpostazioniProgettoQuery): Promise<Result<ImpostazioniVista>> {
    const progetto = this.p.repositoryProgetti.trova(q.idProgetto);
    if (!progetto) return Result.failure(ProgettiErrors.ProgettoNonTrovato(q.idProgetto));
    const git = progetto.dati.haGit;
    const [ramoBase, include, rami, remoti] = git
      ? await Promise.all([this.p.lettoreGit.ramoBase(progetto.cartella), this.p.lettoreGit.fileLocaliDaCopiare(progetto.cartella), this.p.lettoreGit.rami(progetto.cartella), this.p.lettoreGit.ramiRemoti(progetto.cartella)])
      : [undefined, undefined, [], []];
    return Result.success({
      progetto: vistaProgetto(progetto),
      ramoBase: ramoBase ?? null,
      cartellaWorktree: cartellaWorktree(progetto.cartella, '').replace(/[\\/]+$/, ''),
      fileDaCopiare: include ?? [],
      haWorktreeInclude: include !== undefined,
      rami,
      ramiRemoti: rami.filter((r) => remoti.includes(r)),
      soloRemoti: remoti.filter((r) => !rami.includes(r)),
    });
  }
}

export const definizione = definisciHandler(ImpostazioniProgettoQuery.tipo, (p) => new ImpostazioniProgettoHandler(p));
