import { copiaDellaCartella } from '../../../../domain/Progetti/Policies/CopiaDellaCartella';
import { origineCopia } from '../../../../domain/Versioni/Policies/Worktree';
import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { ProgettiErrors } from '../../../Progetti/ProgettiErrors';
import { CopieDiLavoroQuery, type CopiaVista } from './CopieDiLavoroQuery';

const SENZA_CONFRONTO = { avantiBase: 0, dietroBase: 0, unito: false, commit: [], modifiche: [], ultimoCommit: null };

/** Le copie di lavoro del repository di un progetto, ciascuna col suo ramo e le sue sessioni. Senza Git: nessuna. */
export class CopieDiLavoroHandler implements RequestHandler<CopieDiLavoroQuery, Result<CopiaVista[]>> {
  constructor(private readonly p: Porte) {}

  async handle(q: CopieDiLavoroQuery): Promise<Result<CopiaVista[]>> {
    const progetto = this.p.repositoryProgetti.trova(q.idProgetto);
    if (!progetto) return Result.failure(ProgettiErrors.ProgettoNonTrovato(q.idProgetto));
    // Il ramo di base non dipende dall'elenco delle copie: si leggono insieme.
    const [copie, base] = await Promise.all([
      this.p.lettoreGit.copieDiLavoro(progetto.cartella),
      q.dettaglio ? this.p.lettoreGit.ramoBase(progetto.cartella) : Promise.resolve(undefined),
    ]);
    if (copie.length === 0) return Result.success([]);
    const sessioni = this.p.repositorySessioni.elenco().filter((s) => s.istantanea.idProgetto === progetto.id);
    const percorsi = copie.map((c) => c.percorso);
    const viste = await Promise.all(copie.map(async (c): Promise<CopiaVista> => {
      const [stato, confronto] = await Promise.all([
        this.p.lettoreGit.statoRamo(c.percorso),
        q.dettaglio ? this.p.lettoreGit.confronta(c.percorso, base) : Promise.resolve(SENZA_CONFRONTO),
      ]);
      return {
        percorso: c.percorso,
        nome: c.principale ? progetto.nome : this.p.ispettoreCartelle.nomeCartella(c.percorso),
        ramo: stato?.ramo ?? c.ramo,
        principale: c.principale,
        origine: origineCopia(c.percorso, c.principale, progetto.cartella),
        avanti: stato?.avanti ?? 0,
        indietro: stato?.indietro ?? 0,
        haRemoto: stato?.haRemoto ?? false,
        base: base ?? null,
        ...confronto,
        sessioni: sessioni.filter((s) => (copiaDellaCartella(s.istantanea.cartella, percorsi) ?? percorsi[0]) === c.percorso).map((s) => s.id),
      };
    }));
    return Result.success(viste);
  }
}

export const definizione = definisciHandler(CopieDiLavoroQuery.tipo, (p) => new CopieDiLavoroHandler(p));
