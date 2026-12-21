import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { SessioniErrors } from '../../SessioniErrors';
import { ScriviNoteSessioneCommand } from './ScriviNoteSessioneCommand';

/** Oltre questa misura le note si tagliano: sono appunti, non un archivio. */
export const MAX_NOTE = 1_000_000;

export class ScriviNoteSessioneHandler implements RequestHandler<ScriviNoteSessioneCommand, Result<void>> {
  constructor(private readonly p: Porte) {}

  async handle(c: ScriviNoteSessioneCommand): Promise<Result<void>> {
    if (!this.p.repositorySessioni.trova(c.idSessione)) return Result.failure(SessioniErrors.SessioneNonTrovata(c.idSessione));
    this.p.noteSessioni.scrivi(c.idSessione, c.testo.trim() ? c.testo.slice(0, MAX_NOTE) : '');
    return Result.success(undefined);
  }
}

export const definizione = definisciHandler(ScriviNoteSessioneCommand.tipo, (p) => new ScriviNoteSessioneHandler(p));
