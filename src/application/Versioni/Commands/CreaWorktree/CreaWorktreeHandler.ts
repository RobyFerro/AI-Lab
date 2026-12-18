import { normalizzaComando } from '../../../../domain/Progetti/Policies/Impostazioni';
import { testoCodificato, type TestoCodificato } from '../../../../domain/Shared/TestoCodificato';
import { cartellaWorktree, eRamoValido, normalizzaNomeWorktree } from '../../../../domain/Versioni/Policies/Worktree';
import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { ProgettiErrors } from '../../../Progetti/ProgettiErrors';
import { VersioniErrors } from '../../VersioniErrors';
import { CreaWorktreeCommand, type WorktreeCreato } from './CreaWorktreeCommand';

export class CreaWorktreeHandler implements RequestHandler<CreaWorktreeCommand, Result<WorktreeCreato>> {
  constructor(private readonly p: Porte) {}

  async handle(c: CreaWorktreeCommand): Promise<Result<WorktreeCreato>> {
    const progetto = this.p.repositoryProgetti.trova(c.idProgetto);
    if (!progetto) return Result.failure(ProgettiErrors.ProgettoNonTrovato(c.idProgetto));
    if (!progetto.dati.haGit) return Result.failure(VersioniErrors.SenzaGit(progetto.nome));
    const nome = normalizzaNomeWorktree(c.nome);
    if (!nome) return Result.failure(VersioniErrors.NomeWorktreeNonValido());
    const ramo = c.ramo.trim() || `ade/${nome}`;
    if (!eRamoValido(ramo)) return Result.failure(VersioniErrors.RamoNonValido(ramo));
    const partiDa = c.partiDa.trim();
    if (partiDa && !eRamoValido(partiDa)) return Result.failure(VersioniErrors.RamoNonValido(partiDa));
    const comando = c.comando === undefined ? progetto.dati.comandoPreparazione : normalizzaComando(c.comando);
    if (comando === undefined) return Result.failure(ProgettiErrors.ComandoNonValido());
    const percorso = cartellaWorktree(progetto.cartella, nome);
    const locale = partiDa || (await this.p.lettoreGit.ramoBase(progetto.cartella));
    // Il remoto è un di più: se non risponde si parte dal ramo locale e lo si dice, senza bloccare.
    let base = locale, avvisoRemoto: TestoCodificato | undefined;
    if (c.daRemoto && locale) {
      const aggiornato = await this.p.scrittoreGit.aggiornaDalRemoto(progetto.cartella, locale);
      if (aggiornato.ok) base = `origin/${locale}`;
      else {
        const dettaglio = aggiornato.error.description ? '\n' + aggiornato.error.description : '';
        avvisoRemoto = testoCodificato('worktree.remotoNonAggiornato', `Non sono riuscito ad aggiornare «${locale}» dal remoto: il worktree parte dal ramo locale.${dettaglio}`, { ramo: locale, dettaglio });
      }
    }
    const esito = await this.p.scrittoreGit.aggiungiWorktree(progetto.cartella, percorso, ramo, base);
    if (!esito.ok) return Result.failure(esito.error);
    const daCopiare = c.copiaLocali ? ((await this.p.lettoreGit.fileLocaliDaCopiare(progetto.cartella)) ?? []) : [];
    const copiati = daCopiare.length ? await this.p.preparatoreWorktree.copia(progetto.cartella, percorso, daCopiare) : 0;
    const preparato = comando ? await this.p.preparatoreWorktree.esegui(percorso, comando) : Result.success(undefined);
    this.p.log.info('worktree creato', { progetto: progetto.id, percorso, ramo, base, copiati, preparato: preparato.ok });
    const avvisi = avvisoRemoto ? { avvisoRemoto } : {};
    if (!preparato.ok) return Result.success({ percorso, ramo, copiati, ...avvisi, avvisoPreparazione: preparato.error });
    return Result.success({ percorso, ramo, copiati, ...avvisi });
  }
}

export const definizione = definisciHandler(CreaWorktreeCommand.tipo, (p) => new CreaWorktreeHandler(p));
