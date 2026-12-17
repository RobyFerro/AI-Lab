import type { Command } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';
import type { SessioneVista } from '../../SessioneVista';

/** Mette una sessione in archivio (esce dagli elenchi, non si cancella nulla) o la toglie dall'archivio. */
export class ArchiviaSessioneCommand implements Command<Result<SessioneVista>> {
  static readonly tipo = 'Sessioni.ArchiviaSessione';
  readonly tipo = ArchiviaSessioneCommand.tipo;
  constructor(readonly idSessione: string, readonly archiviata: boolean) {}
}
