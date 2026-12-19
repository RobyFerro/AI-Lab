// La chat di una sessione Claude Code: ciò che si vede (voci) e ciò che l'utente può fare (scrivere, rispondere, fermare).
// È flusso, come i byte del terminale: non passa dal mediator.

/** Cosa ha chiesto di fare uno strumento, in una forma che l'interfaccia sa mostrare. */
/** Un pezzo di una modifica a un file: le righe cambiate con quelle attorno. */
export interface PezzoModifica {
  /** La riga da cui il pezzo parte nel file, prima e dopo la modifica; zero tutte e due se la modifica non è stata ancora confrontata col file. */
  readonly daPrima: number;
  readonly daDopo: number;
  /** Le righe col loro segno davanti: spazio se la riga resta, - se è tolta, + se è aggiunta. */
  readonly righe: readonly string[];
  /** Ciò che apre il blocco in cui il pezzo si trova (lo <script> di un componente, per dire): non si mostra, serve a colorare il codice nella lingua giusta. */
  readonly premessa: string;
}

export type DettaglioStrumento =
  | { readonly tipo: 'comando'; readonly comando: string; /** A cosa serve, detto da Claude; può mancare. */ readonly descrizione: string }
  | { readonly tipo: 'modifica'; readonly file: string; /** La modifica riga per riga, coi numeri di riga quando si conoscono. */ readonly pezzi: readonly PezzoModifica[]; readonly aggiunte: number; readonly tolte: number; /** Righe non mostrate, se la modifica è molto lunga. */ readonly altre: number }
  | { readonly tipo: 'file'; readonly file: string; /** Il contenuto, o il suo inizio se è lungo. */ readonly testo: string; /** Il file non c'era: nasce con questo contenuto. */ readonly nuovo: boolean; /** Quante righe ha per intero. */ readonly righe: number }
  | { readonly tipo: 'json'; readonly testo: string };

export interface DomandaChat {
  readonly domanda: string;
  readonly titolo: string;
  readonly multipla: boolean;
  readonly opzioni: readonly { readonly etichetta: string; readonly descrizione: string }[];
}

/** Un avviso della chat: il codice si traduce nell'interfaccia, il dettaglio viene dall'agente così com'è. */
export type CodiceAvvisoChat = 'interrotto' | 'errore' | 'uscita';

/** Un agente di un workflow: chi è, a che punto è, e come ritrovarne i passi. */
export interface AgenteWorkflowChat {
  readonly indice: number;
  /** L'id che gli dà Claude Code; vuoto finché è in coda. */
  readonly id: string;
  readonly etichetta: string;
  readonly fase: string;
  readonly modello: string;
  readonly stato: 'in-coda' | 'in-corso' | 'finito' | 'fallito' | 'fermato';
  readonly ultimoStrumento: string;
  readonly strumenti: number;
  readonly token: number;
  readonly durataMs: number;
  /** L'inizio del compito che ha ricevuto e di ciò che ha riportato. */
  readonly compito: string;
  readonly anteprima: string;
}

/** Il lavoro che uno strumento affida ad altri: un subagent, o un workflow coi suoi agenti. */
export interface AttivitaChat {
  readonly tipo: 'agente' | 'workflow';
  readonly stato: 'in-corso' | 'finito' | 'fallito' | 'fermato';
  /** Lavora mentre la conversazione va avanti. */
  readonly inSfondo: boolean;
  /** Il tipo di subagent (Explore, general-purpose…) o il nome del workflow. */
  readonly nome: string;
  readonly descrizione: string;
  /** Il compito affidato al subagent, com'è stato scritto. */
  readonly compito: string;
  /** Cosa sta facendo adesso, detto da Claude Code. */
  readonly ora: string;
  readonly strumenti: number;
  readonly token: number;
  readonly durataMs: number;
  /** Ciò che il subagent ha riportato alla fine. */
  readonly relazione: string;
  /** Come ritrovarne i passi: l'id del subagent, o quello della corsa del workflow. Vuoto se non si sa. */
  readonly rif: string;
  readonly agenti: readonly AgenteWorkflowChat[];
}

/** Di chi guardare i passi: il subagent lanciato da uno strumento, o un agente di un workflow (idCorsa e idAgente). */
export interface RifAgenteChat { readonly idStrumento: string; readonly idAgente: string; readonly idCorsa: string }

export type VoceChat =
  | { readonly tipo: 'utente'; readonly id: string; readonly testo: string }
  | { readonly tipo: 'assistente'; readonly id: string; readonly testo: string; readonly inCorso: boolean }
  | { readonly tipo: 'strumento'; readonly id: string; readonly nome: string; readonly sintesi: string; readonly dettaglio: DettaglioStrumento; /** fermato: rifiutato o interrotto da te. */ readonly stato: 'in-corso' | 'ok' | 'errore' | 'fermato'; readonly uscita: string; /** Il lavoro affidato ad altri, quando lo strumento lancia un subagent o un workflow. */ readonly attivita?: AttivitaChat }
  | { readonly tipo: 'permesso'; readonly id: string; readonly idStrumento: string; readonly strumento: string; readonly sintesi: string; readonly dettaglio: DettaglioStrumento; readonly descrizione: string; /** Che cosa propone Claude Code per non chiedere più: salvare una regola, lasciar modificare i file per questa sessione, altro; vuoto se non propone nulla. */ readonly sempre: '' | 'regola' | 'modifiche' | 'altro'; /** Chi chiede: il nome dell'agente che lavora per Claude, o «subagent» se non se ne conosce il nome; vuoto se è Claude. */ readonly chi: string; readonly stato: 'in-attesa' | 'consentito' | 'consentito-sempre' | 'negato' | 'annullato' }
  | { readonly tipo: 'domanda'; readonly id: string; readonly idStrumento: string; readonly domande: readonly DomandaChat[]; readonly stato: 'in-attesa' | 'risposta' | 'annullato'; readonly risposte: Readonly<Record<string, string>> }
  | { readonly tipo: 'piano'; readonly id: string; readonly idStrumento: string; readonly testo: string; readonly stato: 'in-attesa' | 'approvato' | 'respinto' | 'annullato' }
  | { readonly tipo: 'avviso'; readonly id: string; readonly codice: CodiceAvvisoChat; readonly dettaglio: string };

/** La risposta dell'utente a una voce che la aspetta (permesso, domanda, piano). */
export type RispostaChat =
  | { readonly tipo: 'consenti'; readonly sempre?: boolean }
  | { readonly tipo: 'nega'; readonly messaggio?: string }
  | { readonly tipo: 'rispondi'; readonly risposte: Readonly<Record<string, string>> };

export interface StatoChat {
  /** L'agente sta lavorando a un messaggio (o ne ha in coda), o a un turno partito da solo alla fine di un lavoro in background. */
  readonly occupato: boolean;
  /** Quanti lavori continuano in background (subagent, workflow, comandi), anche a turno concluso. */
  readonly inSfondo: number;
}

/** Un limite di consumo dell'abbonamento: la finestra di 5 ore, quella di 7 giorni, o quella settimanale di un modello. */
export interface LimiteChat {
  readonly tipo: 'sessione' | 'settimana' | 'modello';
  /** Per il tipo «modello», il nome che gli dà Claude Code (es. «Fable»); vuoto per gli altri. */
  readonly nome: string;
  readonly percento: number;
  /** ISO: quando il consumo si azzera; null se Claude Code non lo dice. */
  readonly scade: string | null;
  readonly gravita: 'normale' | 'attenzione' | 'critico';
}

/**
 * Ciò che Claude Code dice di sé e dell'abbonamento, per la barra della chat.
 * Ogni dato può mancare (testo vuoto, null, elenco vuoto): Claude Code non lo ha detto, e allora non si mostra.
 */
export interface InfoChat {
  /** Id del modello in uso (es. claude-fable-5-2). */
  readonly modello: string;
  readonly nomeModello: string;
  /** L'effort applicato al modello in uso (low … max). */
  readonly effort: string;
  /** La modalità dei permessi (default, auto, plan…). */
  readonly modalita: string;
  readonly contesto: { readonly percento: number; readonly token: number; readonly finestra: number } | null;
  readonly account: { readonly email: string; readonly organizzazione: string; readonly piano: string } | null;
  readonly limiti: readonly LimiteChat[];
  /** ISO: da quando gira il processo di questa chat. */
  readonly avviataIl: string;
  readonly versione: string;
}

/** Dove sta la conversazione di una sessione ferma: serve a rileggerne lo storico dal registro dell'agente. */
export interface OrigineChat { readonly cartella: string; readonly idConversazione: string }

export interface IChat {
  /** Manda un messaggio; false se la sessione non è aperta in chat. */
  invia(idSessione: string, testo: string): boolean;
  rispondi(idSessione: string, idVoce: string, risposta: RispostaChat): void;
  /** Interrompe il turno in corso; la sessione resta aperta. */
  ferma(idSessione: string): void;
  /** Le voci della sessione aperta; per una sessione ferma, quelle rilette dal registro (se c'è l'origine). */
  storico(idSessione: string, origine?: OrigineChat): { voci: VoceChat[]; occupato: boolean; inSfondo: number; info: InfoChat | null };
  /** I passi di un subagent o di un agente di workflow: dalla memoria se sta lavorando in questa chat, altrimenti dal suo registro. */
  agente(idSessione: string, rif: RifAgenteChat, origine?: OrigineChat): VoceChat[];
  /** padre: vuoto per la conversazione; altrimenti lo strumento che ha lanciato il subagent di cui la voce è un passo (arrivano solo quelli dell'ultimo subagent chiesto con agente). */
  suVoce(ascoltatore: (idSessione: string, voce: VoceChat, padre: string) => void): void;
  suStato(ascoltatore: (idSessione: string, stato: StatoChat) => void): void;
  suInfo(ascoltatore: (idSessione: string, info: InfoChat) => void): void;
}
