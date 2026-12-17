import type { Sessione } from '../../domain/Sessioni/Aggregates/Sessione';
import { Result } from '../Common/Results/Result';
import type { Porte } from '../Porte';
import { ProgettiErrors } from '../Progetti/ProgettiErrors';
import { SessioniErrors } from '../Sessioni/SessioniErrors';
import { VersioniErrors } from './VersioniErrors';

/** Su quale copia di lavoro lavora un'operazione Git: quella di una sessione (il suo id),
 *  oppure una copia del progetto indicata per percorso, senza bisogno di una sessione. */
export type BersaglioCopia = string | { readonly idProgetto: string; readonly percorso: string };

export interface CopiaRisolta {
  /** La radice della copia di lavoro (dove si lancia git). */
  readonly radice: string;
  /** La cartella da cui partono i percorsi relativi: quella della sessione, o la copia stessa. */
  readonly cartella: string;
  readonly idProgetto: string;
  readonly sessione?: Sessione;
}

const norm = (x: string) => x.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();

/** Un solo punto che trasforma il bersaglio in una copia di lavoro: il percorso dato dall'interfaccia vale solo se è una copia del progetto. */
export async function risolviCopia(p: Porte, b: BersaglioCopia): Promise<Result<CopiaRisolta>> {
  if (typeof b === 'string') {
    const s = p.repositorySessioni.trova(b);
    if (!s) return Result.failure(SessioniErrors.SessioneNonTrovata(b));
    const radice = await p.lettoreGit.radice(s.istantanea.cartella);
    if (!radice) return Result.failure(VersioniErrors.SenzaCopia(s.istantanea.cartella));
    return Result.success({ radice, cartella: s.istantanea.cartella, idProgetto: s.istantanea.idProgetto, sessione: s });
  }
  const progetto = p.repositoryProgetti.trova(b.idProgetto);
  if (!progetto) return Result.failure(ProgettiErrors.ProgettoNonTrovato(b.idProgetto));
  if (!progetto.dati.haGit) return Result.failure(VersioniErrors.SenzaGit(progetto.nome));
  const copie = await p.lettoreGit.copieDiLavoro(progetto.cartella);
  const copia = copie.find((c) => norm(c.percorso) === norm(b.percorso));
  if (!copia) return Result.failure(VersioniErrors.CopiaNonTrovata(b.percorso));
  const radice = await p.lettoreGit.radice(copia.percorso);
  if (!radice) return Result.failure(VersioniErrors.SenzaCopia(copia.percorso));
  return Result.success({ radice, cartella: copia.percorso, idProgetto: progetto.id });
}
