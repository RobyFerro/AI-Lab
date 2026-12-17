import type { Sessione } from '../../domain/Sessioni/Aggregates/Sessione';
import type { Result } from '../Common/Results/Result';

export interface EsitoAvvio {
  /** L'agente parte fermo su una domanda all'utente; il testo dice quale. */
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
