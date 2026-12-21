import type { Command } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';

/** Toglie da AI Lab un'estensione caricata da una cartella. La cartella resta dov'è. */
export class TogliEstensioneCommand implements Command<Result<void>> {
  static readonly tipo = 'Estensioni.Togli';
  readonly tipo = TogliEstensioneCommand.tipo;
  constructor(readonly cartella: string) {}
}
