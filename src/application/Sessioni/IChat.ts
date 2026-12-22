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
export type CodiceAvvisoChat = 'interrotto' | 'errore' | 'uscita' | /** La conversazione è stata riassunta per fare spazio (il dettaglio dice da quanti a quanti token). */ 'compattata' | /** Un cambio di modalità, modello o effort che Claude Code non ha accettato. */ 'non-cambiato' | /** Claude Code non è partito, o non ha ripreso la conversazione. */ 'non-partito';

/** Un'immagine allegata a un messaggio, come arriva dalla finestra: il tipo e i byte in base64. */
export interface ImmagineChat { readonly tipo: 'image/png' | 'image/jpeg' | 'image/gif' | 'image/webp'; readonly dati: string }

/** Com'è andato un comando di shell che Claude ha lasciato in background. */
export type StatoSfondoChat = 'in-corso' | 'finito' | 'fallito' | 'fermato';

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

/** Una fase di un workflow, come la dichiara il suo script. */
export interface FaseWorkflowChat { readonly titolo: string; readonly dettaglio: string }
/**
 * Ciò che Claude Code salva di un workflow (workflows/<corsa>.json): fasi con la loro descrizione, ciò che lo script ha scritto
 * nel registro, il risultato. Il file si trova di norma a workflow concluso; prima c'è solo l'avanzamento degli agenti.
 */
export interface DettaglioWorkflowChat {
  readonly stato: StatoSfondoChat | null;
  readonly riepilogo: string;
  readonly fasi: readonly FaseWorkflowChat[];
  readonly log: readonly string[];
  /** Il risultato, come testo (JSON rientrato se è un oggetto); vuoto se non c'è. */
  readonly risultato: string;
  readonly agenti: readonly AgenteWorkflowChat[];
}

/** Di chi guardare i passi: il subagent lanciato da uno strumento, o un agente di un workflow (idCorsa e idAgente). */
export interface RifAgenteChat { readonly idStrumento: string; readonly idAgente: string; readonly idCorsa: string }

export type VoceChat =
  | { readonly tipo: 'utente'; readonly id: string; readonly testo: string; /** Le immagini allegate, in piccolo (data URL); una voce vuota è un'immagine che non si è potuta rimpicciolire. */ readonly immagini?: readonly string[] }
  | { readonly tipo: 'assistente'; readonly id: string; readonly testo: string; readonly inCorso: boolean }
  /** Ciò che Claude Code risponde di suo a un comando (/context, /model…): non l'ha scritto il modello. */
  | { readonly tipo: 'comando'; readonly id: string; readonly testo: string }
  | { readonly tipo: 'strumento'; readonly id: string; readonly nome: string; readonly sintesi: string; readonly dettaglio: DettaglioStrumento; /** fermato: rifiutato o interrotto da te. */ readonly stato: 'in-corso' | 'ok' | 'errore' | 'fermato'; readonly uscita: string; /** Il lavoro affidato ad altri, quando lo strumento lancia un subagent o un workflow. */ readonly attivita?: AttivitaChat; /** Il comando continua in background: id è quello che gli dà Claude Code. */ readonly sfondo?: { readonly id: string; readonly stato: StatoSfondoChat } }
  | { readonly tipo: 'permesso'; readonly id: string; readonly idStrumento: string; readonly strumento: string; readonly sintesi: string; readonly dettaglio: DettaglioStrumento; readonly descrizione: string; /** Che cosa propone Claude Code per non chiedere più: salvare una regola, lasciar modificare i file per questa sessione, altro; vuoto se non propone nulla. */ readonly sempre: '' | 'regola' | 'modifiche' | 'altro'; /** Chi chiede: il nome dell'agente che lavora per Claude, o «subagent» se non se ne conosce il nome; vuoto se è Claude. */ readonly chi: string; readonly stato: 'in-attesa' | 'consentito' | 'consentito-sempre' | 'negato' | 'annullato' }
  | { readonly tipo: 'domanda'; readonly id: string; readonly idStrumento: string; readonly domande: readonly DomandaChat[]; readonly stato: 'in-attesa' | 'risposta' | 'annullato'; readonly risposte: Readonly<Record<string, string>> }
  | { readonly tipo: 'piano'; readonly id: string; readonly idStrumento: string; readonly testo: string; readonly stato: 'in-attesa' | 'approvato' | 'respinto' | 'annullato' }
  /** Un turno concluso, e quanto è durato. */
  | { readonly tipo: 'turno'; readonly id: string; readonly durataMs: number }
  | { readonly tipo: 'avviso'; readonly id: string; readonly codice: CodiceAvvisoChat; readonly dettaglio: string };

/** La risposta dell'utente a una voce che la aspetta (permesso, domanda, piano). */
export type RispostaChat =
  | { readonly tipo: 'consenti'; readonly sempre?: boolean }
  | { readonly tipo: 'nega'; readonly messaggio?: string }
  | { readonly tipo: 'rispondi'; readonly risposte: Readonly<Record<string, string>> };

/** Un comando di shell che continua in background (un server, una build lunga). */
export interface ComandoSfondoChat {
  /** L'id che gli dà Claude Code: con quello lo si ferma e se ne legge l'uscita. */
  readonly id: string;
  readonly descrizione: string;
  /** Il comando com'è stato lanciato; vuoto se non si è visto passare. */
  readonly comando: string;
  /** ISO; vuoto se Claude Code non lo dice. */
  readonly avviatoIl: string;
}

export interface StatoChat {
  /** L'agente sta lavorando a un messaggio (o ne ha in coda), o a un turno partito da solo alla fine di un lavoro in background. */
  readonly occupato: boolean;
  /** Quanti subagent e workflow continuano in background, anche a turno concluso: tengono la sessione al lavoro. */
  readonly inSfondo: number;
  /** I comandi di shell in background: non tengono la sessione al lavoro (un server può non finire mai) e si fermano uno per uno. */
  readonly comandi: readonly ComandoSfondoChat[];
  /** Claude Code sta riassumendo la conversazione per fare spazio. */
  readonly compatta: boolean;
}

/** Un modello che Claude Code offre: valore è ciò che gli si chiede (un alias come «sonnet», o un id), id è il modello che ne risulta. */
export interface ModelloChat {
  readonly valore: string;
  readonly id: string;
  readonly nome: string;
  /** I livelli di effort che accetta; vuoto se non ne ha. */
  readonly effort: readonly string[];
  /** Sa decidere da solo quando chiedere i permessi (modalità auto). */
  readonly auto: boolean;
  /** Un modello di una generazione passata: sta in fondo all'elenco. */
  readonly passato: boolean;
}

/** Un comando che Claude Code accetta al posto di un messaggio (/compact, /model, una skill…). */
export interface ComandoChat {
  /** Senza la barra. */
  readonly nome: string;
  readonly descrizione: string;
  /** Come si scrivono gli argomenti, se ne ha (es. «<model>»). */
  readonly argomenti: string;
  readonly alias: readonly string[];
}

/** Ciò che si può cambiare a sessione aperta. valore: la modalità, il valore del modello, o il livello di effort (vuoto: quello predefinito). */
export interface CambioChat { readonly tipo: 'modalita' | 'modello' | 'effort'; readonly valore: string }

/** Ciò che l'agente ha cambiato della sessione e che AI Lab deve ricordare al prossimo avvio. */
export interface CambioSessioneChat {
  /** La conversazione è un'altra (/clear ne apre una nuova). */
  readonly idConversazione?: string;
  /** Il modello scelto dalla chat; vuoto: quello predefinito. */
  readonly modello?: string;
  /** Un messaggio appena mandato dalla chat (ne può venire il nome della sessione). */
  readonly messaggio?: string;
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

/** Un server MCP come lo vede Claude Code. Della configurazione non esce nulla (comandi, argomenti e indirizzi possono portare credenziali). */
export interface ServerMcpChat {
  readonly nome: string;
  /** connected, pending, needs-auth, failed, disabled (come li dice Claude Code; altri si mostrano così come sono). */
  readonly stato: string;
  /** Da dove viene: user, project, local, plugin, claudeai, dynamic… */
  readonly origine: string;
  /** Gli strumenti che offre; null se Claude Code non li ha ancora detti. */
  readonly strumenti: number | null;
  readonly versione: string;
  /** Perché non è collegato, se Claude Code lo dice. */
  readonly errore: string;
}
export type AzioneMcpChat = 'riconnetti' | 'attiva' | 'disattiva';
/** fatto; errore (col motivo di Claude Code, se lo dice); tempo: Claude Code non ha risposto in tempo, e può ancora finire. */
export interface EsitoMcpChat { readonly esito: 'fatto' | 'errore' | 'tempo'; readonly motivo: string }

/** Una domanda a margine già fatta (/btw), con la sua risposta: Claude Code la usa come seguito delle domande successive. */
export interface DomandaMargineChat { readonly domanda: string; readonly risposta: string }
/**
 * Com'è andata una domanda a margine. occupato: Claude Code ne sta già servendo un'altra; tempo: non ha risposto in tempo;
 * errore: col motivo di Claude Code, se lo dice. sintetica: la risposta non viene dal modello ma da Claude Code (non ha potuto chiedere).
 */
export interface EsitoMargineChat { readonly esito: 'fatto' | 'occupato' | 'tempo' | 'errore'; readonly risposta: string; readonly sintetica: boolean; readonly motivo: string }

/** I token di un modello in questa conversazione, come li conta Claude Code (gli stessi di /usage). */
export interface ConsumiModelloChat { readonly modello: string; readonly ingresso: number; readonly uscita: number; readonly cacheLetta: number; readonly cacheScritta: number; /** Dollari, alle tariffe delle API. */ readonly costo: number }
/** I consumi della conversazione dall'inizio, anche attraverso le riprese (da capo dopo /clear): Claude Code li dice alla fine di ogni turno. */
export interface ConsumiSessioneChat { readonly modelli: readonly ConsumiModelloChat[]; /** Dollari, alle tariffe delle API. */ readonly costo: number }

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
  /** I modelli fra cui scegliere, come li elenca Claude Code. */
  readonly modelli: readonly ModelloChat[];
  /** ISO: da quando gira il processo di questa chat. */
  readonly avviataIl: string;
  readonly versione: string;
  /** I server MCP della sessione: dall'avvio, e aggiornati ogni volta che si chiede l'elenco. */
  readonly mcp: readonly ServerMcpChat[];
  /** null finché Claude Code non ha concluso un turno in questo processo. */
  readonly consumiSessione: ConsumiSessioneChat | null;
}

/** Dove sta la conversazione di una sessione ferma: serve a rileggerne lo storico dal registro dell'agente. */
export interface OrigineChat { readonly cartella: string; readonly idConversazione: string }

export interface IChat {
  /** Manda un messaggio, con le immagini allegate; false se la sessione non è aperta in chat. */
  invia(idSessione: string, testo: string, immagini?: readonly ImmagineChat[]): boolean;
  rispondi(idSessione: string, idVoce: string, risposta: RispostaChat): void;
  /** Interrompe il turno in corso; la sessione resta aperta. */
  ferma(idSessione: string): void;
  /** Cambia modalità dei permessi, modello o effort della sessione aperta, anche a turno in corso. */
  imposta(idSessione: string, cambio: CambioChat): void;
  /** I comandi con la barra che la sessione aperta accetta. */
  comandi(idSessione: string): ComandoChat[];
  /** Ferma un comando di shell in background. */
  fermaComando(idSessione: string, idComando: string): void;
  /** La fine dell'uscita di un comando in background; null se non si trova più. */
  uscitaComando(idSessione: string, idComando: string): string | null;
  /** Chiede a Claude Code lo stato dei server MCP; null se la sessione non è aperta in chat. */
  mcp(idSessione: string): Promise<readonly ServerMcpChat[] | null>;
  /**
   * Riconnette un server MCP, o lo attiva o disattiva: per Claude Code la scelta resta per la cartella della sessione, anche ai prossimi avvii.
   */
  agisciMcp(idSessione: string, nome: string, azione: AzioneMcpChat): Promise<EsitoMcpChat>;
  /**
   * Una domanda a margine (/btw): Claude Code risponde guardando la conversazione, anche a turno in corso, senza aggiungerla
   * alla conversazione e senza strumenti. storia: le domande a margine di prima, che la risposta può riprendere.
   */
  aMargine(idSessione: string, domanda: string, storia: readonly DomandaMargineChat[]): Promise<EsitoMargineChat>;
  /** Le voci della sessione aperta; per una sessione ferma, quelle rilette dal registro (se c'è l'origine). */
  storico(idSessione: string, origine?: OrigineChat): { voci: VoceChat[]; occupato: boolean; inSfondo: number; comandi: ComandoSfondoChat[]; compatta: boolean; info: InfoChat | null };
  /** I passi di un subagent o di un agente di workflow: dalla memoria se sta lavorando in questa chat, altrimenti dal suo registro. */
  agente(idSessione: string, rif: RifAgenteChat, origine?: OrigineChat): VoceChat[];
  /** Ciò che Claude Code ha salvato di una corsa di workflow; null se il file non c'è (ancora) o non si legge. */
  workflow(idSessione: string, idCorsa: string, origine?: OrigineChat): DettaglioWorkflowChat | null;
  /** padre: vuoto per la conversazione; altrimenti lo strumento che ha lanciato il subagent di cui la voce è un passo (arrivano solo quelli dell'ultimo subagent chiesto con agente). */
  suVoce(ascoltatore: (idSessione: string, voce: VoceChat, padre: string) => void): void;
  suStato(ascoltatore: (idSessione: string, stato: StatoChat) => void): void;
  suInfo(ascoltatore: (idSessione: string, info: InfoChat) => void): void;
  /** La conversazione è ricominciata da capo (/clear): le voci di prima non valgono più. */
  suAzzerata(ascoltatore: (idSessione: string) => void): void;
  suSessione(ascoltatore: (idSessione: string, cambio: CambioSessioneChat) => void): void;
}
