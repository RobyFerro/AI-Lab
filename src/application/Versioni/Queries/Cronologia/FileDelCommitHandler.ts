import type { ModificaFile } from '../../ILettoreGit';
import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { risolviCopia } from '../../BersaglioCopia';
import { VersioniErrors } from '../../VersioniErrors';
import { FileDelCommitQuery } from './CronologiaQuery';

export class FileDelCommitHandler implements RequestHandler<FileDelCommitQuery, Result<ModificaFile[]>> {
  constructor(private readonly p: Porte) {}

  async handle(q: FileDelCommitQuery): Promise<Result<ModificaFile[]>> {
    if (!/^[0-9a-f]{4,40}$/i.test(q.hash)) return Result.failure(VersioniErrors.PercorsoNonValido(q.hash));
    const copia = await risolviCopia(this.p, q.bersaglio);
    if (!copia.ok) return Result.failure(copia.error);
    return Result.success(await this.p.lettoreGit.fileDelCommit(copia.value.radice, q.hash));
  }
}

export const definizione = definisciHandler(FileDelCommitQuery.tipo, (p) => new FileDelCommitHandler(p));
