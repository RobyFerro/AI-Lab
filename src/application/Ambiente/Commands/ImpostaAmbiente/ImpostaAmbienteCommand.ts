import type { Command } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';
import type { AmbienteVista, LivelloAmbiente } from '../../LivelloAmbiente';

/** Sostituisce le opzioni di Claude di un livello. Per le sessioni già avviate valgono dal prossimo avvio. */
export class ImpostaAmbienteCommand implements Command<Result<AmbienteVista>> {
  static readonly tipo = 'Ambiente.Imposta';
  readonly tipo = ImpostaAmbienteCommand.tipo;
  constructor(readonly livello: LivelloAmbiente, readonly valori: unknown) {}
}
