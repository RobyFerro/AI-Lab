import { copiaDellaCartella } from '../../../../domain/Progetti/Policies/CopiaDellaCartella';
import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { risolviCopia } from '../../BersaglioCopia';
import { ModificheSessioneQuery, type ModificheVista } from './ModificheSessioneQuery';

const norm = (p: string) => p.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();

export class ModificheSessioneHandler implements RequestHandler<ModificheSessioneQuery, Result<ModificheVista>> {
  constructor(private readonly p: Porte) {}

  async handle(q: ModificheSessioneQuery): Promise<Result<ModificheVista>> {
    const copia = await risolviCopia(this.p, q.bersaglio);
    if (!copia.ok) return Result.failure(copia.error);
    const { radice, idProgetto, sessione } = copia.value;
    const d = sessione?.istantanea;
    const [stato, modifiche, consumi] = await Promise.all([
      this.p.lettoreGit.statoRamo(radice),
      this.p.lettoreGit.modifiche(radice),
      d ? this.p.lettoreConsumi.leggi(d.agente, d.idConversazione, q.giorno) : Promise.resolve(undefined),
    ]);
    const toccati = new Set((consumi?.fileToccati ?? []).map(norm));
    const r = norm(radice);
    const sessioni = this.p.repositorySessioni.elenco()
      .filter((x) => x.istantanea.idProgetto === idProgetto && copiaDellaCartella(x.istantanea.cartella, [radice]) === radice)
      .map((x) => ({ id: x.id, nome: x.istantanea.nome, stato: x.stato as string, agente: x.istantanea.agente }));
    return Result.success({
      radice, ramo: stato?.ramo ?? '', avanti: stato?.avanti ?? 0, indietro: stato?.indietro ?? 0, haRemoto: stato?.haRemoto ?? false, sessioni,
      modifiche: modifiche.map((m) => ({ ...m, dellaSessione: toccati.has(`${r}/${norm(m.percorso)}`) })),
    });
  }
}

export const definizione = definisciHandler(ModificheSessioneQuery.tipo, (p) => new ModificheSessioneHandler(p));
