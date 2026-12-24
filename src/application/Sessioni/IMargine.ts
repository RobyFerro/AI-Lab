import type { ChatAMargine } from '../../domain/Sessioni/Policies/Margine';

export type { ChatAMargine, DomandaAMargine } from '../../domain/Sessioni/Policies/Margine';

/** Dove restano le chat a margine fra un avvio e l'altro: nei dati di AI Lab, fuori dai progetti. */
export interface IArchivioMargine {
  /** Vuoto se non ce ne sono; solleva un errore se ci sono ma ora non si possono leggere. */
  leggi(idSessione: string): ChatAMargine[];
  /** Un elenco vuoto toglie il file. */
  scrivi(idSessione: string, chat: readonly ChatAMargine[]): void;
  togli(idSessione: string): void;
}

/** Le chat a margine (/btw) di ogni sessione. Claude Code serve una domanda per volta: le altre aspettano in fila, in ordine. */
export interface IMargine {
  elenco(idSessione: string): readonly ChatAMargine[];
  /** idChat null: apre una chat nuova. Restituisce l'id della chat; null se la domanda è vuota o la chat non c'è più. */
  chiedi(idSessione: string, idChat: string | null, domanda: string): string | null;
  /** Rimette in fila una domanda rimasta senza risposta del modello. */
  riprova(idSessione: string, idChat: string, idDomanda: string): void;
  /** Toglie una domanda ancora in fila; se era l'unica, anche la chat. */
  togliDomanda(idSessione: string, idChat: string, idDomanda: string): void;
  rinomina(idSessione: string, idChat: string, titolo: string): void;
  elimina(idSessione: string, idChat: string): void;
  /** La persona ha visto la risposta. */
  letta(idSessione: string, idChat: string): void;
  /** La sessione è stata eliminata: le sue chat se ne vanno con lei. */
  dimentica(idSessione: string): void;
  /** chat null: eliminata. */
  suCambio(ascoltatore: (idSessione: string, idChat: string, chat: ChatAMargine | null) => void): void;
}
