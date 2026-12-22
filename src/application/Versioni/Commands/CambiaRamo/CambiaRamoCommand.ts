import type { Command } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';
import type { BersaglioCopia } from '../../BersaglioCopia';

/** Porta la copia di lavoro su un altro ramo. Se il ramo c'è solo su «origin», ne crea uno locale che lo segue. */
export class CambiaRamoCommand implements Command<Result<void>> {
  static readonly tipo = 'Versioni.CambiaRamo';
  readonly tipo = CambiaRamoCommand.tipo;
  constructor(readonly bersaglio: BersaglioCopia, readonly ramo: string) {}
}
