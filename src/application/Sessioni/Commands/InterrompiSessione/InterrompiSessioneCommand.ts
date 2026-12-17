import type { Command } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';
export class InterrompiSessioneCommand implements Command<Result<void>> {
  static readonly tipo = 'Sessioni.InterrompiSessione';
  readonly tipo = InterrompiSessioneCommand.tipo;
  constructor(readonly idSessione: string) {}
}
