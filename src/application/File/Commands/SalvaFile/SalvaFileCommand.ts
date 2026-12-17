import type { Command } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';
import type { BersaglioCopia } from '../../../Versioni/BersaglioCopia';

export class SalvaFileCommand implements Command<Result<{ versione: string }>> {
  static readonly tipo = 'File.Salva';
  readonly tipo = SalvaFileCommand.tipo;
  /** versione: quella letta all'apertura; se il file sul disco è cambiato, il salvataggio è rifiutato. */
  constructor(readonly bersaglio: BersaglioCopia, readonly percorso: string, readonly dallaRadice: boolean, readonly testo: string, readonly versione: string) {}
}
