import type { Command } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';

/** Salva una nota; versione è quella letta all'apertura (o all'ultimo salvataggio): se il disco è cambiato, il salvataggio è rifiutato. */
export class SalvaNotaCommand implements Command<Result<{ versione: string }>> {
  static readonly tipo = 'Note.Salva';
  readonly tipo = SalvaNotaCommand.tipo;
  constructor(readonly idProgetto: string, readonly nome: string, readonly testo: string, readonly versione: string) {}
}
