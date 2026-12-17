import { nomiDoppi, pesoAvvio, stimaToken } from '../../../../domain/Harness/Policies/Peso';
import { CATEGORIE, type CategoriaHarness } from '../../../../domain/Harness/Voce';
import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { ProgettiErrors } from '../../../Progetti/ProgettiErrors';
import { HarnessErrors } from '../../HarnessErrors';
import { HarnessQuery, type HarnessVista } from './HarnessQuery';

export class HarnessHandler implements RequestHandler<HarnessQuery, Result<HarnessVista>> {
  constructor(private readonly p: Porte) {}

  async handle(q: HarnessQuery): Promise<Result<HarnessVista>> {
    const progetto = this.p.repositoryProgetti.trova(q.idProgetto);
    if (!progetto) return Result.failure(ProgettiErrors.ProgettoNonTrovato(q.idProgetto));
    if (q.agente !== 'claude' && q.agente !== 'codex') return Result.failure(HarnessErrors.AgenteSenzaHarness(q.agente));
    const altro = q.agente === 'claude' ? 'codex' : 'claude';
    const [l, la] = await Promise.all([this.p.lettoreHarness.leggi(q.agente, progetto.cartella), this.p.lettoreHarness.leggi(altro, progetto.cartella)]);
    const doppi = new Set(nomiDoppi(l.voci));
    const conteggi = Object.fromEntries(CATEGORIE.map((c) => [c, 0])) as Record<CategoriaHarness, number>;
    for (const v of l.voci) conteggi[v.categoria]++;
    return Result.success({
      agente: q.agente,
      voci: l.voci.map((v) => ({ ...v, doppio: doppi.has(v), token: stimaToken(v.caratteriAllAvvio) })),
      conteggi,
      peso: pesoAvvio(l.voci),
      illeggibili: l.illeggibili,
      totaleAltro: la.voci.length,
    });
  }
}

export const definizione = definisciHandler(HarnessQuery.tipo, (p) => new HarnessHandler(p));
