import type { Command } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';

/** Accende o spegne un'estensione, o registra che l'utente si fida di lei. Un campo assente resta com'è. */
export class ImpostaEstensioneCommand implements Command<Result<void>> {
  static readonly tipo = 'Estensioni.Imposta';
  readonly tipo = ImpostaEstensioneCommand.tipo;
  constructor(readonly id: string, readonly accesa?: boolean, readonly fidata?: boolean) {}
}
