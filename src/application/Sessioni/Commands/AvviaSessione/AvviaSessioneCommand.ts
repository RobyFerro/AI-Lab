import type { Command } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';
import type { SessioneVista } from '../../SessioneVista';
export class AvviaSessioneCommand implements Command<Result<SessioneVista>> {
  static readonly tipo = 'Sessioni.AvviaSessione';
  readonly tipo = AvviaSessioneCommand.tipo;
  /** daCapo: la conversazione salvata non c'è più, se ne apre una nuova. */
  constructor(readonly idSessione: string, readonly colonne: number, readonly righe: number, readonly daCapo = false) {}
}
