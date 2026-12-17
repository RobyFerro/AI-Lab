import type { Query } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';
import type { OrigineCopia } from '../../../../domain/Versioni/Policies/Worktree';
import type { ModificaFile } from '../../ILettoreGit';

export interface CopiaVista {
  readonly percorso: string;
  readonly nome: string;
  readonly ramo: string;
  readonly principale: boolean;
  readonly origine: OrigineCopia;
  /** Rispetto al remoto del ramo. */
  readonly avanti: number;
  readonly indietro: number;
  readonly haRemoto: boolean;
  /** Rispetto al ramo di base del progetto. */
  readonly base: string | null;
  readonly avantiBase: number;
  readonly dietroBase: number;
  readonly unito: boolean;
  readonly commit: readonly { readonly hash: string; readonly titolo: string }[];
  readonly modifiche: readonly ModificaFile[];
  readonly ultimoCommit: string | null;
  /** Le sessioni del progetto che lavorano in questa copia. */
  readonly sessioni: string[];
}

export class CopieDiLavoroQuery implements Query<Result<CopiaVista[]>> {
  static readonly tipo = 'Versioni.CopieDiLavoro';
  readonly tipo = CopieDiLavoroQuery.tipo;
  /** dettaglio: false per la lettura leggera (rami e sessioni), true per confronti e modifiche. */
  constructor(readonly idProgetto: string, readonly dettaglio = false) {}
}
