import type { Command } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';

/** Elimina da AI Lab una conversazione trovata sul disco e mai aperta in AI Lab: il registro dell'agente resta, AI Lab non la mostra più. */
export class NascondiConversazioneCommand implements Command<Result<void>> {
  static readonly tipo = 'Sessioni.NascondiConversazione';
  readonly tipo = NascondiConversazioneCommand.tipo;
  constructor(readonly idProgetto: string, readonly idConversazione: string) {}
}
