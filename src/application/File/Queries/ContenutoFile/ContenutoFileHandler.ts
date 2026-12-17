import { eRelativoSicuro, righeCambiate } from '../../../../domain/Versioni/Policies/Percorsi';
import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { assolutoIn, cartellaDeiFile } from '../../CartellaFile';
import { FileErrors } from '../../FileErrors';
import { ContenutoFileQuery, type ContenutoVista } from './ContenutoFileQuery';

const MASSIMO = 2 * 1024 * 1024;

export class ContenutoFileHandler implements RequestHandler<ContenutoFileQuery, Result<ContenutoVista>> {
  constructor(private readonly p: Porte) {}

  async handle(q: ContenutoFileQuery): Promise<Result<ContenutoVista>> {
    if (!eRelativoSicuro(q.percorso)) return Result.failure(FileErrors.PercorsoNonValido(q.percorso));
    // Una sessione può lavorare fuori da Git: allora i percorsi partono dalla sua cartella e non c'è diff.
    const dove = await cartellaDeiFile(this.p, q.bersaglio, q.dallaRadice);
    if (!dove.ok) return Result.failure(dove.error);
    const { cartella, radice } = dove.value;
    const assoluto = assolutoIn(cartella, q.percorso);
    const letto = await this.p.lettoreFile.leggi(assoluto, MASSIMO);
    // Un file cancellato non si legge, ma la sua rimozione si vede nelle differenze.
    const t = letto ?? { testo: '', binario: false, troppoGrande: false, versione: '' };
    const diff = radice && !t.binario ? await this.p.lettoreGit.diff(cartella, q.percorso.replace(/\\/g, '/')) : '';
    if (!letto && !diff) return Result.failure(FileErrors.NonTrovato(q.percorso));
    const { aggiunte, modificate } = righeCambiate(diff);
    let piu = 0, meno = 0;
    for (const r of diff.split('\n')) { if (r.startsWith('+') && !r.startsWith('+++')) piu++; else if (r.startsWith('-') && !r.startsWith('---')) meno++; }
    return Result.success({ percorso: q.percorso, ...t, cartella, diff, righeAggiunte: aggiunte, righeModificate: modificate, aggiunte: piu, rimozioni: meno });
  }
}

export const definizione = definisciHandler(ContenutoFileQuery.tipo, (p) => new ContenutoFileHandler(p));
