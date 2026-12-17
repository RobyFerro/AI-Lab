import type { Command } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';
import type { ProgettoVista } from '../../ProgettoVista';

export class AggiungiProgettoCommand implements Command<Result<ProgettoVista>> {
  static readonly tipo = 'Progetti.AggiungiProgetto';
  readonly tipo = AggiungiProgettoCommand.tipo;
  /** nome vuoto: si usa il nome della cartella. */
  constructor(readonly cartella: string, readonly nome: string) {}
}
