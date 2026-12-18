import type { VoceHarness } from '../../domain/Harness/Voce';
import type { TestoCodificato } from '../../domain/Shared/TestoCodificato';

export interface LetturaHarness {
  readonly voci: readonly VoceHarness[];
  /** File che esistono ma non si leggono (JSON rovinato, permessi): li si segnala invece di tacerli. */
  readonly illeggibili: readonly { readonly percorso: string; readonly motivo: TestoCodificato }[];
}

/** Ciò che un agente trova quando parte in una cartella. Sola lettura. */
export interface ILettoreHarness {
  leggi(agente: 'claude' | 'codex', cartella: string): Promise<LetturaHarness>;
  /** Le prime righe di un file del harness, per l'anteprima. */
  anteprima(percorso: string, righe: number): Promise<string | undefined>;
}
