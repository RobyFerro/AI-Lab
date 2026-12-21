import type { Command } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';

/** Rilegge le estensioni dal disco e riavvia il processo che le esegue: all'avvio di AI Lab e con «Ricarica estensioni». */
export class RiavviaEstensioniCommand implements Command<Result<void>> {
  static readonly tipo = 'Estensioni.Riavvia';
  readonly tipo = RiavviaEstensioniCommand.tipo;
}
