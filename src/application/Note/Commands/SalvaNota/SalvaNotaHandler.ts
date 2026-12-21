import { adattaAlFile } from '../../../../domain/File/Policies/FineRiga';
import { byteUtf8, haImmaginiIncorporate, NOTA_MAX_BYTE } from '../../../../domain/Note/Policies/NomiNote';
import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { fileNota } from '../../CartellaNote';
import { NoteErrors } from '../../NoteErrors';
import { SalvaNotaCommand } from './SalvaNotaCommand';

export class SalvaNotaHandler implements RequestHandler<SalvaNotaCommand, Result<{ versione: string }>> {
  constructor(private readonly p: Porte) {}

  async handle(c: SalvaNotaCommand): Promise<Result<{ versione: string }>> {
    const f = fileNota(this.p, c.idProgetto, c.nome);
    if (!f.ok) return Result.failure(f.error);
    if (byteUtf8(c.testo) > NOTA_MAX_BYTE) return Result.failure(NoteErrors.NonModificabile(c.nome));
    if (haImmaginiIncorporate(c.testo)) return Result.failure(NoteErrors.ImmaginiIncorporate(c.nome));
    const ora = await this.p.lettoreFile.leggi(f.value, NOTA_MAX_BYTE);
    if (!ora) return Result.failure(NoteErrors.NonTrovata(c.nome));
    if (ora.binario || ora.troppoGrande || ora.nonUtf8) return Result.failure(NoteErrors.NonModificabile(c.nome));
    // Le note stanno nel repository: le può cambiare un agente, un pull o un altro programma. Se il disco è cambiato, non si sovrascrive.
    if (ora.versione !== c.versione) return Result.failure(NoteErrors.CambiataSulDisco(c.nome));
    try { await this.p.scrittoreFile.scrivi(f.value, adattaAlFile(c.testo, ora.testo)); }
    catch (e) { return Result.failure(NoteErrors.ScritturaFallita(c.nome, e instanceof Error ? e.message : String(e))); }
    const dopo = await this.p.lettoreFile.leggi(f.value, NOTA_MAX_BYTE);
    return Result.success({ versione: dopo?.versione ?? '' });
  }
}

export const definizione = definisciHandler(SalvaNotaCommand.tipo, (p) => new SalvaNotaHandler(p));
