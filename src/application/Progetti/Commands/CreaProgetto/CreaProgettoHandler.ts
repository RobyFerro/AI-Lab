import { Progetto } from '../../../../domain/Progetti/Aggregates/Progetto';
import { normalizzaNomeCartella } from '../../../../domain/Progetti/Policies/NomeCartella';
import { normalizzaNome } from '../../../../domain/Shared/Testo';
import { testoCodificato, type TestoCodificato } from '../../../../domain/Shared/TestoCodificato';
import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { ProgettiErrors } from '../../ProgettiErrors';
import { vistaProgetto } from '../../ProgettoVista';
import { CreaProgettoCommand, type ProgettoCreato } from './CreaProgettoCommand';

export class CreaProgettoHandler implements RequestHandler<CreaProgettoCommand, Result<ProgettoCreato>> {
  constructor(private readonly p: Porte) {}

  async handle(c: CreaProgettoCommand): Promise<Result<ProgettoCreato>> {
    const dove = this.p.ispettoreCartelle.cartellaEsistente(c.dove);
    if (!dove) return Result.failure(ProgettiErrors.CartellaInesistente(c.dove));
    const nomeCartella = normalizzaNomeCartella(c.nomeCartella);
    if (!nomeCartella) return Result.failure(ProgettiErrors.NomeCartellaNonValido(c.nomeCartella));
    const nome = normalizzaNome(c.nome.trim() === '' ? nomeCartella : c.nome);
    if (!nome) return Result.failure(ProgettiErrors.NomeNonValido());
    const creata = this.p.creatoreCartelle.crea(dove, nomeCartella);
    if (!creata.ok) return Result.failure(creata.error);
    let avvisoGit: TestoCodificato | undefined;
    let conGit = false;
    if (c.conGit) {
      const g = await this.p.scrittoreGit.inizializza(creata.value);
      if (!g.ok) { const dettaglio = g.error.description ?? g.error.message; avvisoGit = testoCodificato('progetto.gitNonCreato', `Cartella creata, ma il repository Git no: ${dettaglio}`, { dettaglio }); }
      else { conGit = true; if (!g.value) avvisoGit = testoCodificato('progetto.senzaPrimoCommit', 'Repository creato senza il primo commit: git non sa ancora chi sei (user.name e user.email). I worktree si potranno creare dopo il primo commit.'); }
    }
    const progetto = Progetto.nuovo(this.p.generatoreId.nuovo(), nome, creata.value, conGit, this.p.orologio.adesso());
    this.p.repositoryProgetti.salva(progetto);
    this.p.log.info('progetto creato', { id: progetto.id, cartella: creata.value, git: conGit });
    return Result.success({ progetto: vistaProgetto(progetto), ...(avvisoGit ? { avvisoGit } : {}) });
  }
}

export const definizione = definisciHandler(CreaProgettoCommand.tipo, (p) => new CreaProgettoHandler(p));
