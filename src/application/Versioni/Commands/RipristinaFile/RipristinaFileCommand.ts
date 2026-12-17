import type { Command } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';
import type { BersaglioCopia } from '../../BersaglioCopia';

/** Butta via le modifiche non salvate in un commit dei file scelti, nella copia di lavoro della sessione. */
export class RipristinaFileCommand implements Command<Result<void>> {
  static readonly tipo = 'Versioni.RipristinaFile';
  readonly tipo = RipristinaFileCommand.tipo;
  constructor(readonly bersaglio: BersaglioCopia, readonly percorsi: readonly string[]) {}
}
