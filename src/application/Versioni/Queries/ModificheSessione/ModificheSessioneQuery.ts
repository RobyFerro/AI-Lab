import type { Query } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';
import type { ModificaStato } from '../../ILettoreGit';
import type { BersaglioCopia } from '../../BersaglioCopia';

export interface ModificheVista {
  readonly radice: string;
  readonly ramo: string;
  readonly avanti: number;
  /** Commit del remoto non ancora presi (dall'ultimo fetch). */
  readonly indietro: number;
  readonly haRemoto: boolean;
  /** Le sessioni che lavorano nella stessa copia di lavoro (questa compresa). */
  readonly sessioni: readonly { readonly id: string; readonly nome: string; readonly stato: string; readonly agente: string }[];
  /** percorso relativo alla radice della copia; dellaSessione: l'agente di questa sessione l'ha scritto (sempre falso senza sessione). */
  readonly modifiche: readonly (ModificaStato & { readonly dellaSessione: boolean })[];
}

export class ModificheSessioneQuery implements Query<Result<ModificheVista>> {
  static readonly tipo = 'Versioni.ModificheSessione';
  readonly tipo = ModificheSessioneQuery.tipo;
  constructor(readonly bersaglio: BersaglioCopia, readonly giorno: string) {}
}
