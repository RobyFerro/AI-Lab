import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { SessioniErrors } from '../../SessioniErrors';
import { NoteSessioneQuery } from './NoteSessioneQuery';

export class NoteSessioneHandler implements RequestHandler<NoteSessioneQuery, Result<string>> {
  constructor(private readonly p: Porte) {}

  async handle(q: NoteSessioneQuery): Promise<Result<string>> {
    if (!this.p.repositorySessioni.trova(q.idSessione)) return Result.failure(SessioniErrors.SessioneNonTrovata(q.idSessione));
    return Result.success(this.p.noteSessioni.leggi(q.idSessione));
  }
}

export const definizione = definisciHandler(NoteSessioneQuery.tipo, (p) => new NoteSessioneHandler(p));
