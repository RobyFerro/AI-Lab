import type { Query } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';
import type { CategoriaHarness, VoceHarness } from '../../../../domain/Harness/Voce';
import type { TestoCodificato } from '../../../../domain/Shared/TestoCodificato';

export interface HarnessVista {
  readonly agente: 'claude' | 'codex';
  readonly voci: readonly (VoceHarness & { readonly doppio: boolean; readonly token: number })[];
  readonly conteggi: Readonly<Record<CategoriaHarness, number>>;
  readonly peso: { readonly totale: number; readonly perCategoria: Readonly<Partial<Record<CategoriaHarness, number>>> };
  readonly illeggibili: readonly { readonly percorso: string; readonly motivo: TestoCodificato }[];
  /** Quante voci ha l'altro agente, per il selettore. */
  readonly totaleAltro: number;
}

export class HarnessQuery implements Query<Result<HarnessVista>> {
  static readonly tipo = 'Harness.Harness';
  readonly tipo = HarnessQuery.tipo;
  constructor(readonly idProgetto: string, readonly agente: string) {}
}
