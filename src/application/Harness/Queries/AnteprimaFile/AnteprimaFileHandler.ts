import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { ProgettiErrors } from '../../../Progetti/ProgettiErrors';
import { HarnessErrors } from '../../HarnessErrors';
import { AnteprimaFileQuery } from './AnteprimaFileQuery';

/** Mostra solo file che il harness del progetto elenca: il renderer non può chiedere un file qualsiasi. */
export class AnteprimaFileHandler implements RequestHandler<AnteprimaFileQuery, Result<string>> {
  constructor(private readonly p: Porte) {}

  async handle(q: AnteprimaFileQuery): Promise<Result<string>> {
    const progetto = this.p.repositoryProgetti.trova(q.idProgetto);
    if (!progetto) return Result.failure(ProgettiErrors.ProgettoNonTrovato(q.idProgetto));
    if (q.agente !== 'claude' && q.agente !== 'codex') return Result.failure(HarnessErrors.AgenteSenzaHarness(q.agente));
    const { voci } = await this.p.lettoreHarness.leggi(q.agente, progetto.cartella);
    const voce = voci.find((v) => v.percorso === q.percorso);
    if (!voce || voce.categoria === 'hook' || voce.categoria === 'permessi' || voce.categoria === 'mcp') return Result.failure(HarnessErrors.FileNonDelHarness(q.percorso));
    return Result.success((await this.p.lettoreHarness.anteprima(q.percorso, 40)) ?? '');
  }
}

export const definizione = definisciHandler(AnteprimaFileQuery.tipo, (p) => new AnteprimaFileHandler(p));
