import { eRelativoSicuro } from '../../../../domain/Versioni/Policies/Percorsi';
import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { SessioniErrors } from '../../../Sessioni/SessioniErrors';
import { FileErrors } from '../../FileErrors';
import { AlberoFileQuery, type AlberoVista } from './AlberoFileQuery';

const NASCOSTE = new Set(['.git']);

export class AlberoFileHandler implements RequestHandler<AlberoFileQuery, Result<AlberoVista>> {
  constructor(private readonly p: Porte) {}

  async handle(q: AlberoFileQuery): Promise<Result<AlberoVista>> {
    const s = this.p.repositorySessioni.trova(q.idSessione);
    if (!s) return Result.failure(SessioniErrors.SessioneNonTrovata(q.idSessione));
    if (q.sottocartella && !eRelativoSicuro(q.sottocartella)) return Result.failure(FileErrors.PercorsoNonValido(q.sottocartella));
    const radice = s.istantanea.cartella;
    const cartella = q.sottocartella ? `${radice}\\${q.sottocartella}` : radice;
    const voci = (await this.p.lettoreFile.elenca(cartella)).filter((v) => !NASCOSTE.has(v.nome));
    voci.sort((a, b) => (a.cartella === b.cartella ? a.nome.localeCompare(b.nome, 'it') : a.cartella ? -1 : 1));
    return Result.success({ radice, voci });
  }
}

export const definizione = definisciHandler(AlberoFileQuery.tipo, (p) => new AlberoFileHandler(p));
