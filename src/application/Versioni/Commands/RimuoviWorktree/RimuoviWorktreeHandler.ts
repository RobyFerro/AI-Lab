import { copiaDellaCartella } from '../../../../domain/Progetti/Policies/CopiaDellaCartella';
import { eViva } from '../../../../domain/Sessioni/Policies/CicloStato';
import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { ProgettiErrors } from '../../../Progetti/ProgettiErrors';
import { VersioniErrors } from '../../VersioniErrors';
import { RimuoviWorktreeCommand, type EsitoRimozione } from './RimuoviWorktreeCommand';

/** Rimuove una copia di lavoro: mai la principale, mai con sessioni vive; con modifiche non salvate solo se l'utente accetta di perderle. */
export class RimuoviWorktreeHandler implements RequestHandler<RimuoviWorktreeCommand, Result<EsitoRimozione>> {
  constructor(private readonly p: Porte) {}

  async handle(c: RimuoviWorktreeCommand): Promise<Result<EsitoRimozione>> {
    const progetto = this.p.repositoryProgetti.trova(c.idProgetto);
    if (!progetto) return Result.failure(ProgettiErrors.ProgettoNonTrovato(c.idProgetto));
    const copie = await this.p.lettoreGit.copieDiLavoro(progetto.cartella);
    const copia = copie.find((x) => copiaDellaCartella(c.percorso, [x.percorso]) === x.percorso && copiaDellaCartella(x.percorso, [c.percorso]) === c.percorso);
    if (!copia) return Result.failure(VersioniErrors.CopiaNonTrovata(c.percorso));
    if (copia.principale) return Result.failure(VersioniErrors.CopiaNonRimovibile('è la cartella da cui nascono gli altri worktree.'));
    const percorsi = copie.map((x) => x.percorso);
    const vive = this.p.repositorySessioni.elenco().filter((s) => s.istantanea.idProgetto === progetto.id && eViva(s.stato) && copiaDellaCartella(s.istantanea.cartella, percorsi) === copia.percorso);
    if (vive.length) return Result.failure(VersioniErrors.CopiaNonRimovibile(`ci lavorano ancora ${vive.map((s) => `«${s.istantanea.nome}»`).join(', ')}.`));
    const confronto = await this.p.lettoreGit.confronta(copia.percorso, undefined);
    if (confronto.modifiche.length && !c.perdiModifiche) return Result.failure(VersioniErrors.CopiaNonRimovibile(`ha ${confronto.modifiche.length} file modificati non ancora in un commit.`));
    const esito = await this.p.scrittoreGit.rimuoviWorktree(progetto.cartella, copia.percorso, confronto.modifiche.length > 0);
    // git può uscire con errore dopo aver già tolto il worktree (un file bloccato nella cartella, su Windows):
    // conta se il worktree c'è ancora, non il codice d'uscita.
    if (!esito.ok) {
      const ancora = (await this.p.lettoreGit.copieDiLavoro(progetto.cartella)).some((x) => x.percorso === copia.percorso);
      if (ancora) return Result.failure(esito.error);
      this.p.log.info('worktree rimosso con errore di git', { percorso: copia.percorso, errore: esito.error.message });
    }
    let motivoRamo: string | undefined;
    if (c.eliminaRamo && copia.ramo) {
      const ramo = await this.p.scrittoreGit.eliminaRamo(progetto.cartella, copia.ramo);
      if (!ramo.ok) motivoRamo = ramo.error.description ? `${ramo.error.message} ${ramo.error.description}` : ramo.error.message;
    }
    this.p.log.info('worktree rimosso', { progetto: progetto.id, percorso: copia.percorso, modifichePerse: confronto.modifiche.length, ramoEliminato: c.eliminaRamo && !motivoRamo, motivoRamo });
    return Result.success(motivoRamo ? { motivoRamo } : {});
  }
}

export const definizione = definisciHandler(RimuoviWorktreeCommand.tipo, (p) => new RimuoviWorktreeHandler(p));
