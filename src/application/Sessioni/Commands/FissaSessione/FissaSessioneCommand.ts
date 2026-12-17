import type { Command } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';
import type { SessioneVista } from '../../SessioneVista';

/** Fissa una sessione in cima all'elenco del suo progetto (o la toglie dalle fissate). */
export class FissaSessioneCommand implements Command<Result<SessioneVista>> {
  static readonly tipo = 'Sessioni.FissaSessione';
  readonly tipo = FissaSessioneCommand.tipo;
  constructor(readonly idSessione: string, readonly fissata: boolean) {}
}
