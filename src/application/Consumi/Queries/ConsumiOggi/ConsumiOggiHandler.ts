import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { ConsumiOggiQuery, type ConsumiOggiVista } from './ConsumiOggiQuery';

export class ConsumiOggiHandler implements RequestHandler<ConsumiOggiQuery, Result<ConsumiOggiVista>> {
  constructor(private readonly p: Porte) {}

  async handle(q: ConsumiOggiQuery): Promise<Result<ConsumiOggiVista>> {
    const avviate = this.p.repositorySessioni.elenco().filter((s) => s.istantanea.giaAvviata && s.istantanea.agente !== 'shell');
    const letture = await Promise.all(avviate.map((s) => this.p.lettoreConsumi.leggi(s.istantanea.agente, s.istantanea.idConversazione, q.giorno)));
    let token = 0, sessioni = 0;
    for (const c of letture) if (c && c.oggi.token > 0) { token += c.oggi.token; sessioni++; }
    return Result.success({ token, sessioni });
  }
}

export const definizione = definisciHandler(ConsumiOggiQuery.tipo, (p) => new ConsumiOggiHandler(p));
