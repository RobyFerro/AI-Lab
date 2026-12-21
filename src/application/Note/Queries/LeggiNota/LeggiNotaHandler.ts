import { NOTA_MAX_BYTE } from '../../../../domain/Note/Policies/NomiNote';
import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { fileNota } from '../../CartellaNote';
import { NoteErrors } from '../../NoteErrors';
import { LeggiNotaQuery, type Nota } from './LeggiNotaQuery';

export class LeggiNotaHandler implements RequestHandler<LeggiNotaQuery, Result<Nota>> {
  constructor(private readonly p: Porte) {}

  async handle(q: LeggiNotaQuery): Promise<Result<Nota>> {
    const f = fileNota(this.p, q.idProgetto, q.nome);
    if (!f.ok) return Result.failure(f.error);
    const letto = await this.p.lettoreFile.leggi(f.value, NOTA_MAX_BYTE);
    if (!letto) return Result.failure(NoteErrors.NonTrovata(q.nome));
    // Una nota che non si potrebbe salvare intera non si apre nell'editor: lì ogni modifica la rovinerebbe.
    if (letto.binario || letto.troppoGrande || letto.nonUtf8) return Result.failure(NoteErrors.NonModificabile(q.nome));
    return Result.success({ testo: letto.testo, versione: letto.versione });
  }
}

export const definizione = definisciHandler(LeggiNotaQuery.tipo, (p) => new LeggiNotaHandler(p));
