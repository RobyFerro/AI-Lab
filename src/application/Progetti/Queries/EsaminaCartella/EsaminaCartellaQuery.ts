import type { Query } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';

/** Che cosa AI Lab trova in una cartella prima di aggiungerla come progetto. */
export interface EsameCartella {
  readonly cartella: string;
  readonly nomeSuggerito: string;
  /** null: la cartella non è un repository Git. */
  readonly git: { readonly ramoBase: string | null; readonly worktree: number } | null;
  readonly claude: { readonly istruzioni: boolean; readonly skill: number; readonly agenti: number };
  readonly codex: { readonly istruzioni: boolean };
}

export class EsaminaCartellaQuery implements Query<Result<EsameCartella>> {
  static readonly tipo = 'Progetti.EsaminaCartella';
  readonly tipo = EsaminaCartellaQuery.tipo;
  constructor(readonly cartella: string) {}
}
