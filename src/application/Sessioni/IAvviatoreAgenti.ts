import type { Sessione } from '../../domain/Sessioni/Aggregates/Sessione';
import type { InterfacciaClaude } from '../../domain/Shared/Agente';
import type { Result } from '../Common/Results/Result';

/**
 * Il motivo d'attesa di Claude Code che chiede se fidarsi della cartella. È un codice, non un testo: resta nella sessione
 * (anche salvata) e la presentation lo traduce. Gli altri motivi arrivano dall'agente e si mostrano come sono.
 */
export const ATTESA_FIDUCIA_CARTELLA = 'ailab:fiducia-cartella';
/** In chat: l'agente aspetta il permesso per uno strumento (segue il nome dello strumento) o la risposta a una sua domanda. */
export const ATTESA_PERMESSO = 'ailab:permesso:';
export const ATTESA_DOMANDA = 'ailab:domanda';

export interface EsitoAvvio {
  /** L'agente parte fermo su una domanda all'utente: ATTESA_FIDUCIA_CARTELLA o il testo dell'agente. */
  readonly inAttesa?: string;
}

export interface OpzioniAvvio {
  readonly riprendi: boolean;
  readonly colonne: number;
  readonly righe: number;
  /** Il programma scelto nelle preferenze; senza, si cerca nel PATH. */
  readonly programma?: string;
  /** Le opzioni di Claude risolte sui tre livelli (null: variabile da togliere). */
  readonly ambiente?: Readonly<Record<string, string | null>>;
  /** Solo Claude Code: la CLI in un terminale (predefinito) o la chat. */
  readonly interfaccia?: InterfacciaClaude;
}

/** Avvia e ferma il processo di una sessione. L'uscita del processo torna come evento RegistraEventoAgente. */
export interface IAvviatoreAgenti {
  avvia(sessione: Sessione, opzioni: OpzioniAvvio): Result<EsitoAvvio>;
  interrompi(idSessione: string): void;
  eVivo(idSessione: string): boolean;
}

/** Il trasporto dei byte del terminale: non passa dal mediator (è flusso, non un caso d'uso). */
export interface ITerminali {
  scrivi(idSessione: string, dati: string): void;
  dimensiona(idSessione: string, colonne: number, righe: number): void;
  storico(idSessione: string): string;
  suDati(ascoltatore: (idSessione: string, dati: string) => void): void;
}
