import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { risolviCopia } from '../../BersaglioCopia';
import { attribuzioneDi } from '../../../../domain/Versioni/Policies/Attribuzione';
import { disegnaGrafo } from '../../../../domain/Versioni/Policies/Grafo';
import { ricordaCommitDelRegistro, sessioniDelProgetto } from '../../Attribuzioni';
import { CronologiaQuery, type CronologiaVista } from './CronologiaQuery';

export class CronologiaHandler implements RequestHandler<CronologiaQuery, Result<CronologiaVista>> {
  constructor(private readonly p: Porte) {}

  async handle(q: CronologiaQuery): Promise<Result<CronologiaVista>> {
    const copia = await risolviCopia(this.p, q.bersaglio);
    if (!copia.ok) return Result.failure(copia.error);
    const { radice, idProgetto } = copia.value;
    const [stato, commit] = await Promise.all([this.p.lettoreGit.statoRamo(radice), this.p.lettoreGit.cronologia(radice, Math.min(Math.max(q.limite, 1), 500), q.tutti)]);
    // Chi ha fatto cosa. Una query che scrive: ricorda gli hash letti dal registro, perché il registro può sparire
    // (eccezione voluta alla regola query = sola lettura; la scrittura è idempotente).
    const sessioni = sessioniDelProgetto(this.p, idProgetto);
    const giorno = this.p.orologio.adesso().slice(0, 10);
    await Promise.all(sessioni.filter((x) => x.agente !== 'shell').map(async (x) => ricordaCommitDelRegistro(this.p, x, await this.p.lettoreConsumi.leggi(x.agente, x.istantanea.idConversazione, giorno))));
    const attribuzioni = this.p.repositoryAttribuzioni.perSessioni(sessioni.map((x) => x.id));
    const grafo = disegnaGrafo(commit.map((c) => ({ hash: c.hash, genitori: c.genitori ?? [] })));
    return Result.success({
      radice, ramo: stato?.ramo ?? '',
      commit: commit.map((c, i) => { const g = grafo[i]!; const a = attribuzioneDi(c.hash, attribuzioni); return a ? { ...c, grafo: g, sessione: { id: a.idSessione, origine: a.origine } } : { ...c, grafo: g }; }),
    });
  }
}

export const definizione = definisciHandler(CronologiaQuery.tipo, (p) => new CronologiaHandler(p));
