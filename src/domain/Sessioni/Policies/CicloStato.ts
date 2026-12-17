/** Gli stati di una sessione, come li vede l'utente. */
export type StatoSessione =
  | 'mai-avviata'
  | 'al-lavoro'
  | 'ti-aspetta'
  | 'turno-concluso'
  | 'attiva'
  | 'errore'
  | 'da-riprendere'
  | 'chiusa';

/** Ciò che succede a un agente, già tradotto dal suo formato. */
export type EventoAgente =
  /** inAttesa: l'agente parte già fermo su una domanda (per Claude Code: fidarsi della cartella). */
  | { readonly tipo: 'avviata'; readonly riportaStato: boolean; readonly inAttesa?: string }
  /** L'agente è pronto a ricevere un prompt (Claude Code: hook SessionStart). */
  | { readonly tipo: 'pronta' }
  | { readonly tipo: 'prompt' }
  | { readonly tipo: 'strumento' }
  | { readonly tipo: 'attesa'; readonly motivo?: string }
  | { readonly tipo: 'fine-turno' }
  /** interrotta: l'ha fermata l'utente da AI Lab; il codice d'uscita di un processo ucciso non è un errore. */
  | { readonly tipo: 'uscita'; readonly codice: number; readonly interrotta?: boolean };

const VIVI: readonly StatoSessione[] = ['al-lavoro', 'ti-aspetta', 'turno-concluso', 'attiva'];

export function eViva(stato: StatoSessione): boolean {
  return VIVI.includes(stato);
}

/**
 * La macchina a stati. Un evento che non ha senso nello stato attuale lo lascia com'è:
 * un hook che arriva tardi non deve far risorgere una sessione chiusa.
 */
export function prossimoStato(attuale: StatoSessione, evento: EventoAgente, riprendibile: boolean): StatoSessione {
  if (evento.tipo === 'avviata') return !evento.riportaStato ? 'attiva' : evento.inAttesa ? 'ti-aspetta' : 'turno-concluso';
  if (!eViva(attuale)) return attuale;
  switch (evento.tipo) {
    case 'prompt':
    case 'strumento':
      return attuale === 'attiva' ? 'attiva' : 'al-lavoro';
    case 'attesa':
      // Solo un'attesa a metà lavoro (un permesso, una domanda) ferma l'agente. Dopo un turno concluso
      // la notifica di inattività non cambia nulla: aspettava già un prompt.
      return attuale === 'al-lavoro' ? 'ti-aspetta' : attuale;
    case 'fine-turno':
      return attuale === 'attiva' ? 'attiva' : 'turno-concluso';
    case 'pronta':
      return attuale === 'ti-aspetta' ? 'turno-concluso' : attuale;
    case 'uscita':
      if (evento.codice !== 0 && !evento.interrotta) return 'errore';
      return riprendibile ? 'da-riprendere' : 'chiusa';
  }
}

/** Alla riapertura di AI Lab nessun processo è vivo: ciò che lo era si riprende o risulta chiuso. */
export function statoAllaRiapertura(stato: StatoSessione, riprendibile: boolean): StatoSessione {
  if (!eViva(stato)) return stato;
  return riprendibile ? 'da-riprendere' : 'chiusa';
}
