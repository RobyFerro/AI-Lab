import type { Command } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';
import type { SessioneVista } from '../../SessioneVista';

/** Cambia il nome di una sessione, anche mentre è in esecuzione. */
export class RinominaSessioneCommand implements Command<Result<SessioneVista>> {
  static readonly tipo = 'Sessioni.RinominaSessione';
  readonly tipo = RinominaSessioneCommand.tipo;
  constructor(readonly idSessione: string, readonly nome: string) {}
}
