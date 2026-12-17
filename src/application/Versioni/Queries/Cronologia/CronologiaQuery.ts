import type { Query } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';
import type { CommitLog, ModificaFile } from '../../ILettoreGit';
import type { BersaglioCopia } from '../../BersaglioCopia';

import type { OrigineAttribuzione } from '../../../../domain/Versioni/Policies/Attribuzione';
import type { RigaGrafo } from '../../../../domain/Versioni/Policies/Grafo';

export interface CommitAttribuito extends CommitLog {
  /** La sessione che l'ha fatto, se AI Lab lo sa davvero (pannello Commit o registro dell'agente). */
  readonly sessione?: { readonly id: string; readonly origine: OrigineAttribuzione };
  /** Dove sta il commit nel disegno del grafo. */
  readonly grafo: RigaGrafo;
}

export interface CronologiaVista { readonly radice: string; readonly ramo: string; readonly commit: readonly CommitAttribuito[] }

export class CronologiaQuery implements Query<Result<CronologiaVista>> {
  static readonly tipo = 'Versioni.Cronologia';
  readonly tipo = CronologiaQuery.tipo;
  constructor(readonly bersaglio: BersaglioCopia, readonly limite: number, readonly tutti = false) {}
}

export class FileDelCommitQuery implements Query<Result<ModificaFile[]>> {
  static readonly tipo = 'Versioni.FileDelCommit';
  readonly tipo = FileDelCommitQuery.tipo;
  constructor(readonly bersaglio: BersaglioCopia, readonly hash: string) {}
}
