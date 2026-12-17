import { finestraDiContesto } from '../../../../domain/Consumi/Policies/Finestra';
import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { ProgettiErrors } from '../../../Progetti/ProgettiErrors';
import { ConsumiProgettoQuery, type ConsumiProgettoVista, type ConsumiSessioneVista } from './ConsumiProgettoQuery';

export class ConsumiProgettoHandler implements RequestHandler<ConsumiProgettoQuery, Result<ConsumiProgettoVista>> {
  constructor(private readonly p: Porte) {}

  async handle(q: ConsumiProgettoQuery): Promise<Result<ConsumiProgettoVista>> {
    if (!this.p.repositoryProgetti.trova(q.idProgetto)) return Result.failure(ProgettiErrors.ProgettoNonTrovato(q.idProgetto));
    const sessioni = this.p.repositorySessioni.elenco().filter((s) => s.istantanea.idProgetto === q.idProgetto && s.istantanea.giaAvviata && s.istantanea.agente !== 'shell');
    const letture = await Promise.all(sessioni.map((s) => this.p.lettoreConsumi.leggi(s.istantanea.agente, s.istantanea.idConversazione, q.giorno)));
    const oggi = { token: 0, cacheLetta: 0, durata: 0 };
    const perSessione: Record<string, ConsumiSessioneVista> = {};
    letture.forEach((c, i) => {
      if (!c) return;
      oggi.token += c.oggi.token; oggi.cacheLetta += c.oggi.cacheLetta; oggi.durata += c.oggi.durata;
      perSessione[sessioni[i]!.id] = { token: c.ingresso + c.uscita + c.cacheScritta, durata: c.durataTurni.reduce((a, b) => a + b, 0), contesto: c.contesto, finestra: finestraDiContesto(c.modello) };
    });
    return Result.success({ oggi, sessioni: perSessione });
  }
}

export const definizione = definisciHandler(ConsumiProgettoQuery.tipo, (p) => new ConsumiProgettoHandler(p));
