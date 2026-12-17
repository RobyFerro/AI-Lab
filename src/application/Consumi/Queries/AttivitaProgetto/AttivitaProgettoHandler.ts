import { ultimiGiorni } from '../../../../domain/Consumi/Policies/Giorni';
import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { ProgettiErrors } from '../../../Progetti/ProgettiErrors';
import { AttivitaProgettoQuery, type AttivitaVista, type RigaAttivita } from './AttivitaProgettoQuery';

/** Quanto hanno lavorato gli agenti del progetto, letto dai loro registri: oggi per sessione, e gli ultimi 7 giorni. */
export class AttivitaProgettoHandler implements RequestHandler<AttivitaProgettoQuery, Result<AttivitaVista>> {
  constructor(private readonly p: Porte) {}

  async handle(q: AttivitaProgettoQuery): Promise<Result<AttivitaVista>> {
    if (!this.p.repositoryProgetti.trova(q.idProgetto)) return Result.failure(ProgettiErrors.ProgettoNonTrovato(q.idProgetto));
    const sessioni = this.p.repositorySessioni.elenco().filter((s) => s.istantanea.idProgetto === q.idProgetto);
    const letture = await Promise.all(sessioni.map((s) => (s.istantanea.giaAvviata ? this.p.lettoreConsumi.leggi(s.istantanea.agente, s.istantanea.idConversazione, q.giorno) : Promise.resolve(undefined))));
    const giorni = ultimiGiorni(q.giorno, 7);
    const settimana = giorni.map((giorno) => ({ giorno, token: 0 }));
    const totale = { turni: 0, durata: 0, token: 0, cacheLetta: 0 };
    const agenti = new Map<string, { sessioni: number; token: number | null }>();
    const oggi: RigaAttivita[] = sessioni.map((s, i) => {
      const c = letture[i];
      const a = agenti.get(s.istantanea.agente) ?? { sessioni: 0, token: null };
      a.sessioni++;
      agenti.set(s.istantanea.agente, a);
      if (!c) return { idSessione: s.id, turni: null, durata: null, token: null, cacheLetta: null };
      giorni.forEach((g, k) => { settimana[k]!.token += c.perGiorno[g]?.token ?? 0; });
      totale.turni += c.oggi.turni; totale.durata += c.oggi.durata; totale.token += c.oggi.token; totale.cacheLetta += c.oggi.cacheLetta;
      a.token = (a.token ?? 0) + c.oggi.token;
      return { idSessione: s.id, turni: c.oggi.turni, durata: c.oggi.durata, token: c.oggi.token, cacheLetta: c.oggi.cacheLetta };
    });
    return Result.success({ oggi, totale, settimana, perAgente: [...agenti].map(([agente, v]) => ({ agente, ...v })) });
  }
}

export const definizione = definisciHandler(AttivitaProgettoQuery.tipo, (p) => new AttivitaProgettoHandler(p));
