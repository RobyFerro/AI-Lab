import { eRelativoSicuro } from '../../../../domain/Versioni/Policies/Percorsi';
import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { risolviCopia } from '../../BersaglioCopia';
import { VersioniErrors } from '../../VersioniErrors';
import { RipristinaFileCommand } from './RipristinaFileCommand';

export class RipristinaFileHandler implements RequestHandler<RipristinaFileCommand, Result<void>> {
  constructor(private readonly p: Porte) {}

  async handle(c: RipristinaFileCommand): Promise<Result<void>> {
    const copia = await risolviCopia(this.p, c.bersaglio);
    if (!copia.ok) return Result.failure(copia.error);
    if (c.percorsi.length === 0) return Result.failure(VersioniErrors.NessunFile());
    const sbagliato = c.percorsi.find((x) => !eRelativoSicuro(x));
    if (sbagliato !== undefined) return Result.failure(VersioniErrors.PercorsoNonValido(sbagliato));
    const r = await this.p.scrittoreGit.ripristina(copia.value.radice, c.percorsi);
    if (!r.ok) return r;
    this.p.log.info('file ripristinati', { sessione: copia.value.sessione?.id, file: c.percorsi.length });
    return Result.success(undefined);
  }
}

export const definizione = definisciHandler(RipristinaFileCommand.tipo, (p) => new RipristinaFileHandler(p));
