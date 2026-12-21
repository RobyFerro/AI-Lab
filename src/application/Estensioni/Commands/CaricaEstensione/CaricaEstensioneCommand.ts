import type { Command } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';
import type { EstensioneVista } from '../../Estensioni';

/**
 * Carica un'estensione da una cartella, in modalità sviluppo: AI Lab la legge da lì a ogni avvio.
 * Parte solo dopo che l'utente ha confermato di fidarsi (ImpostaEstensione con fidata).
 */
export class CaricaEstensioneCommand implements Command<Result<EstensioneVista>> {
  static readonly tipo = 'Estensioni.Carica';
  readonly tipo = CaricaEstensioneCommand.tipo;
  constructor(readonly cartella: string) {}
}
