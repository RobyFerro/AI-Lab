// I messaggi fra AI Lab e il processo delle estensioni. Viaggiano con postMessage (clonazione strutturata):
// solo dati, niente funzioni.

/** Un'estensione da eseguire, come la manda AI Lab. */
export interface EstensioneNelHost {
  readonly id: string;
  readonly versione: string;
  readonly cartella: string;
  /** Il percorso completo del file da eseguire. */
  readonly principale: string;
  readonly allAvvio: boolean;
  /** I comandi che la avviano, se non è ancora partita. */
  readonly comandi: readonly string[];
  /** La cartella dei suoi dati (globalState, globalStoragePath). */
  readonly cartellaDati: string;
}

// Le forme che arrivano fino alla finestra stanno nei contratti: il renderer non vede questo file.
export type { VoceStatoDto as VoceStato, LivelloEstensioneDto as LivelloRegistro, VoceSceltaDto as VoceScelta, DomandaEstensioneDto as Domanda } from '../contracts/api';
import type { VoceStatoDto as VoceStato, LivelloEstensioneDto as LivelloRegistro, DomandaEstensioneDto as Domanda } from '../contracts/api';

export type VersoHost =
  | { readonly tipo: 'avvia'; readonly versioneApp: string; readonly estensioni: readonly EstensioneNelHost[] }
  | { readonly tipo: 'esegui'; readonly chiamata: number; readonly comando: string; readonly argomenti: readonly unknown[] }
  /** La risposta dell'utente a una domanda: il testo della scelta del messaggio, o l'indice della voce scelta; null se ha chiuso. */
  | { readonly tipo: 'risposta'; readonly richiesta: number; readonly valore: string | number | null }
  | { readonly tipo: 'ping'; readonly n: number }
  | { readonly tipo: 'ferma' };

export type DalHost =
  | { readonly tipo: 'pronto' }
  | { readonly tipo: 'stato'; readonly id: string; readonly stato: 'attiva' | 'in-attesa' | 'errore'; readonly motivo: string }
  | { readonly tipo: 'registro'; readonly id: string; readonly livello: LivelloRegistro; readonly testo: string }
  | { readonly tipo: 'voce'; readonly voce: VoceStato }
  | { readonly tipo: 'voceVia'; readonly chiave: string }
  | { readonly tipo: 'chiedi'; readonly richiesta: number; readonly id: string; readonly domanda: Domanda }
  | { readonly tipo: 'esito'; readonly chiamata: number; readonly ok: boolean; readonly valore?: unknown; readonly errore?: string }
  | { readonly tipo: 'pong'; readonly n: number }
  | { readonly tipo: 'fermato' };

/** L'id usato nel registro per ciò che non appartiene a un'estensione precisa. */
export const ID_HOST = '';
