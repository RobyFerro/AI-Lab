import type { TestoCodificato } from '../Shared/TestoCodificato';

export type CategoriaHarness = 'istruzioni' | 'skill' | 'agenti' | 'comandi' | 'hook' | 'mcp' | 'permessi' | 'plugin';
/** Da dove arriva una voce: il repository, la copia locale non versionata, l'utente, un plugin, una cartella superiore. */
export type AmbitoHarness = 'progetto' | 'locale' | 'personale' | 'plugin' | 'superiore';

export interface VoceHarness {
  readonly categoria: CategoriaHarness;
  readonly ambito: AmbitoHarness;
  readonly nome: string;
  readonly descrizione: string;
  /** Quando la descrizione la scrive AI Lab (non viene dal file): il codice per tradurla. */
  readonly descrizioneCodificata?: TestoCodificato;
  /** Il file da cui è letta (per hook, permessi e MCP: il file di impostazioni). */
  readonly percorso: string;
  /** Quanto testo l'agente carica a ogni avvio per questa voce, in caratteri. */
  readonly caratteriAllAvvio: number;
  /** Per i plugin: il plugin di provenienza. */
  readonly plugin?: string;
  readonly modificato?: string;
}

export const CATEGORIE: readonly CategoriaHarness[] = ['istruzioni', 'skill', 'agenti', 'comandi', 'hook', 'mcp', 'permessi', 'plugin'];
