/** Una conversazione di un agente trovata sul disco, avviata o no da AI Lab. */
export interface ConversazioneTrovata {
  readonly id: string;
  /** La cartella in cui l'agente lavorava (come la scrive il registro). */
  readonly cartella: string;
  /** La prima richiesta dell'utente, accorciata: serve a riconoscerla. */
  readonly titolo: string;
  readonly inizio: string | null;
  readonly ultimo: string | null;
  /** Falso se la cartella non c'è più (per esempio un worktree rimosso): si vede, ma non si riprende. */
  readonly cartellaEsiste?: boolean;
}

/** Legge le conversazioni che un agente conserva per una cartella (oggi: Claude Code, ~/.claude/projects). */
export interface ILettoreConversazioni {
  elenca(cartella: string): Promise<ConversazioneTrovata[]>;
}
