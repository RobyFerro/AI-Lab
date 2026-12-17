import type { Command } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';
import type { BersaglioCopia } from '../../BersaglioCopia';

export interface EsitoCommit { readonly hash: string; readonly inviato: boolean; /** Perché l'invio non è riuscito, se era chiesto: il commit resta fatto. */ readonly motivoInvio?: string }

export class CommitCommand implements Command<Result<EsitoCommit>> {
  static readonly tipo = 'Versioni.Commit';
  readonly tipo = CommitCommand.tipo;
  constructor(readonly bersaglio: BersaglioCopia, readonly percorsi: readonly string[], readonly messaggio: string, readonly correggi: boolean, readonly invia: boolean) {}
}
