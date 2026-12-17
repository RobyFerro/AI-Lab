import type { EventoAgente } from '../../../../domain/Sessioni/Policies/CicloStato';
import type { Command } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';
export class RegistraEventoAgenteCommand implements Command<Result<void>> {
  static readonly tipo = 'Sessioni.RegistraEventoAgente';
  readonly tipo = RegistraEventoAgenteCommand.tipo;
  constructor(readonly idSessione: string, readonly evento: EventoAgente) {}
}
