import type { Command } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';

/**
 * La sessione segue ciò che l'agente ha cambiato mentre lavorava: la conversazione (in chat, /clear ne apre una nuova)
 * e il modello scelto dalla chat. Vale dal prossimo avvio: il processo aperto è già così.
 * E il messaggio mandato dalla chat: una sessione creata senza nome prende quello del primo.
 */
export class AllineaSessioneCommand implements Command<Result<void>> {
  static readonly tipo = 'Sessioni.AllineaSessione';
  readonly tipo = AllineaSessioneCommand.tipo;
  constructor(readonly idSessione: string, readonly cambio: { readonly idConversazione?: string; readonly modello?: string; readonly messaggio?: string }) {}
}
