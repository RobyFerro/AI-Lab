import type { TestoCodificato } from '../../../../domain/Shared/TestoCodificato';
import type { Command } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';
import type { ProgettoVista } from '../../ProgettoVista';

export interface ProgettoCreato { readonly progetto: ProgettoVista; /** Se git non ha potuto fare il primo commit (identità non impostata). */ readonly avvisoGit?: TestoCodificato }

/** Crea una cartella nuova dentro «dove», facoltativamente con un repository Git, e la aggiunge come progetto. */
export class CreaProgettoCommand implements Command<Result<ProgettoCreato>> {
  static readonly tipo = 'Progetti.Crea';
  readonly tipo = CreaProgettoCommand.tipo;
  constructor(readonly dove: string, readonly nomeCartella: string, readonly nome: string, readonly conGit: boolean) {}
}
