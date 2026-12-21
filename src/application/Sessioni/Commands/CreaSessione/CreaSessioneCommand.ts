import type { Command } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';
import type { SessioneVista } from '../../SessioneVista';
export class CreaSessioneCommand implements Command<Result<SessioneVista>> {
  static readonly tipo = 'Sessioni.CreaSessione';
  readonly tipo = CreaSessioneCommand.tipo;
  /** cartella vuota: la cartella del progetto. Altrimenti deve stare dentro il progetto o uno dei suoi worktree. */
  /** modello undefined: quello del progetto; vuoto: il predefinito dell'agente. */
  constructor(readonly idProgetto: string, readonly nome: string, readonly agente: string, readonly cartella = '', readonly modello?: string, readonly argomenti = '',
    /** Il nome è provvisorio: la sessione prenderà quello del primo messaggio. */
    readonly nomeAutomatico = false) {}
}
