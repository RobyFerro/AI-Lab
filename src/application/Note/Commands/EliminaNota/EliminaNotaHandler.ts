import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { fileNota } from '../../CartellaNote';
import { NoteErrors } from '../../NoteErrors';
import { EliminaNotaCommand } from './EliminaNotaCommand';

export class EliminaNotaHandler implements RequestHandler<EliminaNotaCommand, Result<void>> {
  constructor(private readonly p: Porte) {}

  async handle(c: EliminaNotaCommand): Promise<Result<void>> {
    const f = fileNota(this.p, c.idProgetto, c.nome);
    if (!f.ok) return Result.failure(f.error);
    try { await this.p.scrittoreFile.elimina(f.value); }
    catch (e) { return Result.failure(NoteErrors.ScritturaFallita(c.nome, e instanceof Error ? e.message : String(e))); }
    this.p.log.info('nota eliminata', { nome: c.nome });
    return Result.success(undefined);
  }
}

export const definizione = definisciHandler(EliminaNotaCommand.tipo, (p) => new EliminaNotaHandler(p));
