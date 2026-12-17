import type { Preferenze } from '../../../../domain/Preferenze/Policies/Preferenze';
import type { Command } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';

/** Valore vuoto: torna al predefinito. Restituisce le preferenze aggiornate. */
export class ImpostaPreferenzaCommand implements Command<Result<Preferenze>> {
  static readonly tipo = 'Preferenze.Imposta';
  readonly tipo = ImpostaPreferenzaCommand.tipo;
  constructor(readonly chiave: string, readonly valore: string) {}
}
