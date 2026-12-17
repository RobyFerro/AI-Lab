import type { Command } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';
import type { SessioneVista } from '../../SessioneVista';

/** Porta in AI Lab una conversazione di Claude Code nata fuori: diventa una sessione «da riprendere». */
export class RiprendiConversazioneCommand implements Command<Result<SessioneVista>> {
  static readonly tipo = 'Sessioni.RiprendiConversazione';
  readonly tipo = RiprendiConversazioneCommand.tipo;
  constructor(readonly idProgetto: string, readonly idConversazione: string, readonly nome: string) {}
}
