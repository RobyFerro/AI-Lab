import type { Command } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';
import type { ProgettoVista } from '../../ProgettoVista';

export interface DatiImpostazioni {
  readonly nome: string;
  readonly agentePredefinito: string;
  readonly modello: string;
  readonly doveLavorano: string;
  readonly comandoPreparazione: string;
  readonly note: string;
}

export class ImpostaProgettoCommand implements Command<Result<ProgettoVista>> {
  static readonly tipo = 'Progetti.Imposta';
  readonly tipo = ImpostaProgettoCommand.tipo;
  constructor(readonly idProgetto: string, readonly dati: DatiImpostazioni) {}
}
