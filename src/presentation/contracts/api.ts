// Il contratto fra il renderer e il processo principale. Cambiarlo è una decisione, non un effetto collaterale.

export interface ErroreDto {
  readonly codice: string;
  readonly messaggio: string;
  readonly descrizione?: string;
}

export type RispostaIpc<T> = { readonly ok: true; readonly valore: T } | { readonly ok: false; readonly errore: ErroreDto };

/** Su quale copia di lavoro: l'id di una sessione, oppure una copia del progetto indicata per percorso. */
export type BersaglioDto = string | { readonly idProgetto: string; readonly percorso: string };

export interface ProgettoDto {
  readonly id: string;
  readonly nome: string;
  readonly cartella: string;
  readonly haGit: boolean;
  readonly agentePredefinito: string;
  readonly modello: string;
  readonly doveLavorano: 'principale' | 'worktree';
  readonly comandoPreparazione: string;
  readonly note: string;
}

export interface ConversazioneEsternaDto {
  readonly id: string;
  readonly cartella: string;
  readonly titolo: string;
  readonly inizio: string | null;
  readonly ultimo: string | null;
  readonly cartellaEsiste?: boolean;
}

export interface PreferenzeDto {
  /** Vuoto: il programma si cerca nel PATH. */
  readonly percorsi: { readonly claude: string; readonly codex: string; readonly shell: string };
  readonly notifiche: boolean;
  /** Cosa ha scelto l'utente. */
  readonly lingua: SceltaLinguaDto;
  /** La lingua in uso: la scelta, o per «sistema» quella di Windows (inglese se non è conosciuta). */
  readonly linguaEffettiva: LinguaDto;
  /** Come si aprono le sessioni Claude Code da ora in poi. */
  readonly interfacciaClaude: InterfacciaClaudeDto;
  readonly terminale: TerminaleDto;
  readonly chat: AspettoChatDto;
}

/** Come si legge la chat: caratteri (vuoto: quelli di AI Lab), grandezza in percentuale, larghezza massima della colonna in pixel. */
export interface AspettoChatDto { readonly carattere: string; readonly carattereCodice: string; readonly dimensione: number; readonly larghezza: number; readonly vista: 'essenziale' | 'dettagliata' }
export const ASPETTO_CHAT_PREDEFINITO: AspettoChatDto = { carattere: '', carattereCodice: '', dimensione: 100, larghezza: 780, vista: 'essenziale' };

export type InterfacciaClaudeDto = 'terminale' | 'chat';

/** Codice ISO 639 di una lingua dell'interfaccia: una delle cartelle in contracts/lingue. */
export type LinguaDto = string;
export type SceltaLinguaDto = 'sistema' | LinguaDto;

export type TemaTerminaleDto = 'ailab-scuro' | 'ailab-chiaro' | 'dracula' | 'one-dark' | 'tokyo-night' | 'nord' | 'gruvbox-scuro' | 'monokai' | 'solarized-scuro' | 'solarized-chiaro';
/** Il profilo del terminale (come in iTerm2). */
export interface TerminaleDto {
  readonly carattere: string;
  readonly dimensione: number;
  readonly peso: 'leggero' | 'normale' | 'medio';
  readonly interlinea: number;
  readonly spaziatura: number;
  readonly cursore: 'blocco' | 'barra' | 'sottolineato';
  readonly lampeggio: boolean;
  readonly tema: TemaTerminaleDto;
  readonly storico: number;
  readonly copiaSelezione: boolean;
  readonly grassettoBrillante: boolean;
  readonly contrasto: number;
}

export type ChiavePreferenzaDto = 'percorso.claude' | 'percorso.codex' | 'percorso.shell' | 'notifiche' | 'lingua' | 'claude.interfaccia' | `terminale.${keyof TerminaleDto}` | `chat.${keyof AspettoChatDto}`;

export interface ImpostazioniDto {
  readonly progetto: ProgettoDto;
  readonly ramoBase: string | null;
  readonly cartellaWorktree: string;
  readonly fileDaCopiare: readonly string[];
  readonly haWorktreeInclude: boolean;
  readonly rami: readonly string[];
  /** I rami locali che ci sono anche su «origin». */
  readonly ramiRemoti: readonly string[];
  /** I rami di «origin» che non hanno ancora un ramo locale. */
  readonly soloRemoti: readonly string[];
}

export interface DatiImpostazioniDto {
  readonly nome: string;
  readonly agentePredefinito: string;
  readonly modello: string;
  readonly doveLavorano: 'principale' | 'worktree';
  readonly comandoPreparazione: string;
  readonly note: string;
}

export type StatoSessioneDto =
  | 'mai-avviata' | 'al-lavoro' | 'ti-aspetta' | 'turno-concluso' | 'attiva' | 'errore' | 'da-riprendere' | 'chiusa';

/** Il browser di una sessione, come lo vede il pannello. */
export interface SchedaBrowserDto { readonly id: number; readonly titolo: string; readonly url: string; readonly caricamento: boolean }
export type AzioneScheda = 'nuova' | 'attiva' | 'chiudi';

export interface StatoBrowserDto {
  readonly schede: readonly SchedaBrowserDto[];
  readonly attiva: number | null;
  /** Della scheda attiva. */
  readonly url: string;
  readonly titolo: string;
  readonly caricamento: boolean;
  readonly indietro: boolean;
  readonly avanti: boolean;
  /** L'agente lo ha usato negli ultimi secondi. */
  readonly agente: boolean;
  /** L'agente è fermo: la persona ha preso il controllo o ha premuto Ferma; le sue azioni sono rifiutate finché non lo restituisce. */
  readonly pausa: boolean;
  /** Un gesto dell'agente che aspetta il consenso della persona (inviare, cancellare, pagare, credenziali, account). */
  readonly conferma: ConfermaBrowserDto | null;
  /** Le ultime chiamate dell'agente al browser, dalla più vecchia. */
  readonly registro: readonly VoceRegistroBrowserDto[];
}
export type RischioBrowser = 'invio' | 'eliminazione' | 'pagamento' | 'credenziali' | 'account';
export interface ConfermaBrowserDto {
  readonly id: number;
  readonly rischio: RischioBrowser;
  readonly gesto: 'click' | 'type' | 'enter';
  /** Il nome del pulsante, del link o del campo. */
  readonly nome: string;
  /** Quando scade (millisecondi dell'epoca): senza risposta vale «no». */
  readonly scade: number;
}
/** Ciò che ha fatto la persona nel browser mentre l'agente lo usava: il pannello lo dice nella lingua in uso. */
export type GestoPersonaBrowser = 'preso' | 'fermato' | 'esc' | 'restituito';
export interface VoceRegistroBrowserDto {
  readonly ora: number;
  /** Lo strumento chiamato dall'agente; «person» per un gesto della persona. */
  readonly strumento: string;
  /** Cosa ha fatto l'agente, com'è (nomi di strumenti, ref, indirizzi); per la persona un GestoPersonaBrowser. */
  readonly sintesi: string;
  readonly esito: 'ok' | 'errore' | 'negato' | 'pausa' | 'persona';
  /** Quanto è durata la chiamata. */
  readonly ms: number;
  /** Quanto è passato dalla fine della chiamata precedente: il tempo del modello fra un'azione e l'altra. */
  readonly attesa: number | null;
}
export interface LimitiDto {
  readonly x: number; readonly y: number; readonly width: number; readonly height: number;
  /** La misura di tutto il pannello del browser: cambia solo quando la persona ridimensiona il pannello o la finestra. */
  readonly cornice?: { readonly larghezza: number; readonly altezza: number };
}
/** ferma = ferma il caricamento; ferma-agente = l'agente si ferma (pausa); restituisci = l'agente può riprendere. */
export type ComandoBrowser = 'indietro' | 'avanti' | 'ricarica' | 'ferma' | 'ferma-agente' | 'restituisci';

export interface SessioneDto {
  readonly id: string;
  readonly idProgetto: string;
  readonly nome: string;
  readonly agente: string;
  readonly cartella: string;
  readonly stato: StatoSessioneDto;
  /** ISO: da quando la sessione è nello stato attuale. */
  readonly statoDal: string;
  /** Perché ti aspetta, quando l'agente lo dice. */
  readonly motivo: string | null;
  readonly riprendibile: boolean;
  readonly modello: string;
  readonly argomenti: string;
  readonly creataIl: string;
  /** Fissata in cima all'elenco del progetto. */
  readonly fissata: boolean;
  /** In archivio: fuori dagli elenchi, si vede col filtro «Archiviate». */
  readonly archiviata: boolean;
  /** Con quale interfaccia è partita l'ultima volta: vale finché la sessione è aperta. */
  readonly interfaccia: InterfacciaClaudeDto;
}

/** La chat di una sessione Claude Code (stessa forma di application/Sessioni/IChat). */
/** Un pezzo di una modifica a un file: le righe cambiate con quelle attorno. */
export interface PezzoModificaDto {
  /** La riga da cui il pezzo parte nel file, prima e dopo la modifica; zero tutte e due se la modifica non è stata ancora confrontata col file. */
  readonly daPrima: number;
  readonly daDopo: number;
  /** Le righe col loro segno davanti: spazio se la riga resta, - se è tolta, + se è aggiunta. */
  readonly righe: readonly string[];
  /** Ciò che apre il blocco in cui il pezzo si trova (lo <script> di un componente, per dire): non si mostra, serve a colorare il codice nella lingua giusta. */
  readonly premessa: string;
}

export type DettaglioStrumentoDto =
  | { readonly tipo: 'comando'; readonly comando: string; /** A cosa serve, detto da Claude; può mancare. */ readonly descrizione: string }
  | { readonly tipo: 'modifica'; readonly file: string; /** La modifica riga per riga, coi numeri di riga quando si conoscono. */ readonly pezzi: readonly PezzoModificaDto[]; readonly aggiunte: number; readonly tolte: number; /** Righe non mostrate, se la modifica è molto lunga. */ readonly altre: number }
  | { readonly tipo: 'file'; readonly file: string; /** Il contenuto, o il suo inizio se è lungo. */ readonly testo: string; /** Il file non c'era: nasce con questo contenuto. */ readonly nuovo: boolean; /** Quante righe ha per intero. */ readonly righe: number }
  | { readonly tipo: 'json'; readonly testo: string };
export interface DomandaChatDto { readonly domanda: string; readonly titolo: string; readonly multipla: boolean; readonly opzioni: readonly { readonly etichetta: string; readonly descrizione: string }[] }
/** Un agente di un workflow: chi è, a che punto è, e come ritrovarne i passi. */
export interface AgenteWorkflowChatDto {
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
export interface AttivitaChatDto {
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
  readonly agenti: readonly AgenteWorkflowChatDto[];
}

/** Di chi guardare i passi: il subagent lanciato da uno strumento, o un agente di un workflow (idCorsa e idAgente). */
export interface RifAgenteChatDto { readonly idStrumento: string; readonly idAgente: string; readonly idCorsa: string }

export type VoceChatDto =
  | { readonly tipo: 'utente'; readonly id: string; readonly testo: string; /** Le immagini allegate, in piccolo (data URL); una voce vuota è un'immagine che non si è potuta rimpicciolire. */ readonly immagini?: readonly string[] }
  | { readonly tipo: 'assistente'; readonly id: string; readonly testo: string; readonly inCorso: boolean }
  /** Ciò che Claude Code risponde di suo a un comando (/context, /model…): non l'ha scritto il modello. */
  | { readonly tipo: 'comando'; readonly id: string; readonly testo: string }
  | { readonly tipo: 'strumento'; readonly id: string; readonly nome: string; readonly sintesi: string; readonly dettaglio: DettaglioStrumentoDto; /** fermato: rifiutato o interrotto da te. */ readonly stato: 'in-corso' | 'ok' | 'errore' | 'fermato'; readonly uscita: string; readonly attivita?: AttivitaChatDto; /** Il comando continua in background: id è quello che gli dà Claude Code. */ readonly sfondo?: { readonly id: string; readonly stato: 'in-corso' | 'finito' | 'fallito' | 'fermato' } }
  | { readonly tipo: 'permesso'; readonly id: string; readonly idStrumento: string; readonly strumento: string; readonly sintesi: string; readonly dettaglio: DettaglioStrumentoDto; readonly descrizione: string; /** Che cosa propone Claude Code per non chiedere più: salvare una regola, lasciar modificare i file per questa sessione, altro; vuoto se non propone nulla. */ readonly sempre: '' | 'regola' | 'modifiche' | 'altro'; /** Chi chiede: il nome dell'agente che lavora per Claude, o «subagent» se non se ne conosce il nome; vuoto se è Claude. */ readonly chi: string; readonly stato: 'in-attesa' | 'consentito' | 'consentito-sempre' | 'negato' | 'annullato' }
  | { readonly tipo: 'domanda'; readonly id: string; readonly idStrumento: string; readonly domande: readonly DomandaChatDto[]; readonly stato: 'in-attesa' | 'risposta' | 'annullato'; readonly risposte: Readonly<Record<string, string>> }
  | { readonly tipo: 'piano'; readonly id: string; readonly idStrumento: string; readonly testo: string; readonly stato: 'in-attesa' | 'approvato' | 'respinto' | 'annullato' }
  /** Un turno concluso, e quanto è durato. */
  | { readonly tipo: 'turno'; readonly id: string; readonly durataMs: number }
  | { readonly tipo: 'avviso'; readonly id: string; readonly codice: 'interrotto' | 'errore' | 'uscita' | 'compattata' | 'non-cambiato' | 'non-partito'; readonly dettaglio: string };
/** Un'immagine allegata a un messaggio: il tipo e i byte in base64. */
export interface ImmagineChatDto { readonly tipo: 'image/png' | 'image/jpeg' | 'image/gif' | 'image/webp'; readonly dati: string }
/** Quante immagini porta un messaggio, e quanto può pesare ognuna (byte): oltre, Claude non le accetta. */
export const MAX_IMMAGINI_CHAT = 10;
export const MAX_BYTE_IMMAGINE_CHAT = 3_500_000;
/** Un comando di shell che continua in background. */
export interface ComandoSfondoChatDto { readonly id: string; readonly descrizione: string; /** Vuoto se non si è visto passare. */ readonly comando: string; /** ISO; vuoto se non si sa. */ readonly avviatoIl: string }
/** Un modello fra cui scegliere: valore è ciò che si chiede a Claude Code, id il modello che ne risulta. */
export interface ModelloChatDto { readonly valore: string; readonly id: string; readonly nome: string; /** I livelli di effort che accetta. */ readonly effort: readonly string[]; /** Sa decidere da solo quando chiedere i permessi. */ readonly auto: boolean; /** Di una generazione passata. */ readonly passato: boolean }
/** Un comando con la barra che Claude Code accetta al posto di un messaggio; nome senza la barra. */
export interface ComandoChatDto { readonly nome: string; readonly descrizione: string; readonly argomenti: string; readonly alias: readonly string[] }
/** Ciò che si cambia a sessione aperta. valore: la modalità, il valore del modello, o il livello di effort (vuoto: il predefinito). */
export interface CambioChatDto { readonly tipo: 'modalita' | 'modello' | 'effort'; readonly valore: string }
/** Le modalità dei permessi che si possono scegliere a sessione aperta. */
export const MODALITA_CHAT = ['default', 'acceptEdits', 'plan', 'auto', 'dontAsk'] as const;
export type RispostaChatDto =
  | { readonly tipo: 'consenti'; readonly sempre?: boolean }
  | { readonly tipo: 'nega'; readonly messaggio?: string }
  | { readonly tipo: 'rispondi'; readonly risposte: Readonly<Record<string, string>> };
export interface StatoChatDto { readonly occupato: boolean; /** Subagent e workflow che continuano in background anche a turno concluso. */ readonly inSfondo: number; /** I comandi di shell in background: si fermano uno per uno. */ readonly comandi: readonly ComandoSfondoChatDto[]; /** Claude Code sta riassumendo la conversazione per fare spazio. */ readonly compatta: boolean }
/** Un limite di consumo dell'abbonamento: 5 ore («sessione»), 7 giorni («settimana») o settimanale di un modello (nome dice quale). */
export interface LimiteChatDto { readonly tipo: 'sessione' | 'settimana' | 'modello'; readonly nome: string; readonly percento: number; readonly scade: string | null; readonly gravita: 'normale' | 'attenzione' | 'critico' }
/** Ciò che Claude Code dice di sé e dell'abbonamento. Ogni dato può mancare (testo vuoto, null, elenco vuoto): allora non si mostra. */
export interface InfoChatDto {
  readonly modello: string;
  readonly nomeModello: string;
  readonly effort: string;
  readonly modalita: string;
  readonly contesto: { readonly percento: number; readonly token: number; readonly finestra: number } | null;
  readonly account: { readonly email: string; readonly organizzazione: string; readonly piano: string } | null;
  readonly limiti: readonly LimiteChatDto[];
  readonly modelli: readonly ModelloChatDto[];
  /** ISO: da quando gira il processo di questa chat. */
  readonly avviataIl: string;
  readonly versione: string;
  readonly mcp: readonly ServerMcpChatDto[];
  /** I consumi della conversazione come li conta Claude Code (gli stessi di /usage); null finché non ha concluso un turno. */
  readonly consumiSessione: ConsumiSessioneChatDto | null;
}
export interface ConsumiModelloChatDto { readonly modello: string; readonly ingresso: number; readonly uscita: number; readonly cacheLetta: number; readonly cacheScritta: number; readonly costo: number }
/** costo: dollari alle tariffe delle API (con un abbonamento è un equivalente, non una spesa). */
export interface ConsumiSessioneChatDto { readonly modelli: readonly ConsumiModelloChatDto[]; readonly costo: number }
export interface FaseWorkflowChatDto { readonly titolo: string; readonly dettaglio: string }
/** Ciò che Claude Code ha salvato di una corsa di workflow (di norma a corsa conclusa): fasi, registro dello script, risultato. */
export interface DettaglioWorkflowChatDto { readonly stato: 'in-corso' | 'finito' | 'fallito' | 'fermato' | null; readonly riepilogo: string; readonly fasi: readonly FaseWorkflowChatDto[]; readonly log: readonly string[]; readonly risultato: string; readonly agenti: readonly AgenteWorkflowChatDto[] }
/**
 * Una domanda a margine (/btw). in-fila: aspetta che Claude Code finisca con un'altra. esito, quando non è riuscita: occupato, tempo
 * (nessuna risposta in tempo), interrotta (AI Lab si è chiuso prima), errore. sintetica: risposta di Claude Code, non del modello.
 */
export interface DomandaMargineDto { readonly id: string; readonly domanda: string; readonly risposta: string; readonly stato: 'in-fila' | 'attesa' | 'fatto' | 'errore'; readonly esito: '' | 'occupato' | 'tempo' | 'errore' | 'interrotta'; readonly motivo: string; readonly sintetica: boolean }
/** Una chat a margine di una sessione. Le date sono ISO; daLeggere: è arrivata una risposta non ancora guardata. */
export interface ChatMargineDto { readonly id: string; readonly titolo: string; readonly creataIl: string; readonly aggiornataIl: string; readonly daLeggere: boolean; readonly domande: readonly DomandaMargineDto[] }
/** Quanto sono lunghi, al più, una domanda a margine e il titolo di una chat. */
export const MARGINE_CHAT = { domanda: 4000, titolo: 80 } as const;

/** Un server MCP della sessione. stato: connected, pending, needs-auth, failed, disabled (o altro, come lo dice Claude Code). */
export interface ServerMcpChatDto { readonly nome: string; readonly stato: string; readonly origine: string; /** null: non ancora detti. */ readonly strumenti: number | null; readonly versione: string; readonly errore: string }
export type AzioneMcpChatDto = 'riconnetti' | 'attiva' | 'disattiva';
export const AZIONI_MCP_CHAT: readonly AzioneMcpChatDto[] = ['riconnetti', 'attiva', 'disattiva'];
/** tempo: Claude Code non ha risposto in tempo, e può ancora finire. */
/** Un'estensione come la vede l'interfaccia. problema: perché non può partire; erroreHost: l'errore scritto dall'estensione. */
export interface EstensioneDto {
  readonly id: string;
  readonly nome: string;
  readonly versione: string;
  readonly descrizione: string;
  readonly cartella: string;
  readonly origine: 'installata' | 'sviluppo';
  readonly stato: 'attiva' | 'in-attesa' | 'spenta' | 'da-confermare' | 'non-valida' | 'errore' | 'senza-estensioni';
  readonly accesa: boolean;
  readonly fidata: boolean;
  readonly problema: string;
  readonly erroreHost: string;
  readonly comandi: readonly { readonly comando: string; readonly titolo: string; readonly categoria: string }[];
}

/** Una voce che un'estensione mette nella barra di stato. */
export interface VoceStatoDto {
  readonly chiave: string;
  readonly id: string;
  readonly allineamento: 'sinistra' | 'destra';
  /** Più alta: più a sinistra. */
  readonly priorita: number;
  readonly testo: string;
  readonly suggerimento: string;
  /** Il comando eseguito col clic; vuoto: la voce non si clicca. */
  readonly comando: string;
}

export type LivelloEstensioneDto = 'info' | 'avviso' | 'errore';
export interface VoceSceltaDto { readonly etichetta: string; readonly descrizione: string; readonly dettaglio: string }
/** Ciò che un'estensione chiede all'utente: un messaggio (con scelte facoltative) o una scelta da un elenco. */
export type DomandaEstensioneDto =
  | { readonly tipo: 'messaggio'; readonly livello: LivelloEstensioneDto; readonly testo: string; readonly scelte: readonly string[] }
  | { readonly tipo: 'scelta'; readonly titolo: string; readonly segnaposto: string; readonly voci: readonly VoceSceltaDto[] };
export interface RichiestaEstensioneDto { readonly richiesta: number; readonly id: string; readonly domanda: DomandaEstensioneDto }
/** id vuoto: il processo delle estensioni, o console.log di un'estensione. */
export interface RigaRegistroEstensioniDto { readonly ora: string; readonly id: string; readonly livello: LivelloEstensioneDto; readonly testo: string }
export interface StatoEstensioniDto { readonly voci: readonly VoceStatoDto[]; readonly richieste: readonly RichiestaEstensioneDto[]; readonly registro: readonly RigaRegistroEstensioniDto[] }
/** cambiate: lo stato di qualche estensione è cambiato (si rilegge l'elenco). */
export type EventoEstensioniDto =
  | { readonly tipo: 'cambiate' }
  | { readonly tipo: 'voci'; readonly voci: readonly VoceStatoDto[] }
  | { readonly tipo: 'richiesta'; readonly richiesta: RichiestaEstensioneDto }
  | { readonly tipo: 'richiestaChiusa'; readonly richiesta: number }
  | { readonly tipo: 'registro'; readonly riga: RigaRegistroEstensioniDto };
export interface EsitoComandoEstensioneDto { readonly ok: boolean; readonly errore?: string }

/** A che punto è l'aggiornamento di AI Lab. «non-disponibile»: build di sviluppo; «nessuno»: non si è ancora controllato. */
export interface StatoAggiornamentoDto {
  readonly fase: 'nessuno' | 'non-disponibile' | 'controllo' | 'aggiornato' | 'scarico' | 'pronto' | 'errore';
  /** La versione nuova, se ce n'è una. */
  readonly versione: string;
  readonly percento: number;
  readonly errore: string;
}

export interface EsitoMcpChatDto { readonly esito: 'fatto' | 'errore' | 'tempo'; readonly motivo: string }

export interface ModificaDto { readonly percorso: string; readonly aggiunte: number | null; readonly rimozioni: number | null; readonly nuovo: boolean }

export interface CopiaDto {
  readonly percorso: string;
  readonly nome: string;
  readonly ramo: string;
  readonly principale: boolean;
  /** principale, creata da AI Lab, creata da Claude Code, altro. */
  readonly origine: 'principale' | 'ade' | 'claude' | 'altro';
  readonly avanti: number;
  readonly indietro: number;
  readonly haRemoto: boolean;
  /** Confronto col ramo di base: presente solo nella lettura con dettaglio. */
  readonly base: string | null;
  readonly avantiBase: number;
  readonly dietroBase: number;
  readonly unito: boolean;
  readonly commit: readonly { readonly hash: string; readonly titolo: string }[];
  readonly modifiche: readonly ModificaDto[];
  readonly ultimoCommit: string | null;
  readonly sessioni: readonly string[];
}

export interface AzioneDto { readonly ora: string; readonly strumento: string; readonly dettaglio: string }

export interface ReportDto {
  readonly disponibile: boolean;
  readonly motivo: string | null;
  readonly modello: string | null;
  readonly inizio: string | null;
  readonly turni: number;
  readonly ingresso: number;
  readonly uscita: number;
  readonly cacheLetta: number;
  readonly cacheScritta: number;
  readonly contesto: number;
  readonly finestra: number;
  readonly perTurno: readonly number[];
  readonly rispostaMedia: number | null;
  readonly durataTotale: number;
  readonly azioni: readonly AzioneDto[];
  /** Commit attribuiti alla sessione. */
  readonly commit: number;
  /** Subagent e agenti dei workflow: quanti e i loro token, già compresi nei totali. */
  readonly subagenti: { readonly numero: number; readonly token: number };
  readonly oggi: { readonly token: number; readonly durata: number; readonly turni: number; readonly cacheLetta: number };
}

export interface ConsumiProgettoDto {
  readonly oggi: { readonly token: number; readonly cacheLetta: number; readonly durata: number };
  readonly sessioni: Readonly<Record<string, { readonly token: number; readonly durata: number; readonly contesto: number; readonly finestra: number }>>;
}

export interface ConsumiOggiDto { readonly token: number; readonly sessioni: number }

export type CategoriaHarnessDto = 'istruzioni' | 'skill' | 'agenti' | 'comandi' | 'hook' | 'mcp' | 'permessi' | 'plugin';

export interface VoceHarnessDto {
  readonly categoria: CategoriaHarnessDto;
  readonly ambito: 'progetto' | 'locale' | 'personale' | 'plugin' | 'superiore';
  readonly nome: string;
  readonly descrizione: string;
  readonly percorso: string;
  readonly token: number;
  readonly doppio: boolean;
  readonly plugin?: string;
  readonly modificato?: string;
}

export interface HarnessDto {
  readonly agente: 'claude' | 'codex';
  readonly voci: readonly VoceHarnessDto[];
  readonly conteggi: Readonly<Record<CategoriaHarnessDto, number>>;
  readonly peso: { readonly totale: number; readonly perCategoria: Readonly<Partial<Record<CategoriaHarnessDto, number>>> };
  readonly illeggibili: readonly { readonly percorso: string; readonly motivo: string }[];
  readonly totaleAltro: number;
}

export interface ModificaSessioneDto extends ModificaDto { readonly stato: 'M' | 'A' | 'D' | 'R' | 'U'; readonly dellaSessione: boolean }

/** I rami fra cui può passare una copia di lavoro. */
export interface RamiDto {
  /** Vuoto se HEAD è staccato. */
  readonly corrente: string;
  /** occupato: il nome dell'altra copia di lavoro che ha già quel ramo (Git non lo permette due volte). */
  readonly locali: readonly { readonly nome: string; readonly occupato: string | null }[];
  readonly soloRemoti: readonly string[];
}

export interface ModificheDto {
  readonly radice: string;
  readonly ramo: string;
  readonly avanti: number;
  readonly indietro: number;
  readonly haRemoto: boolean;
  readonly sessioni: readonly { readonly id: string; readonly nome: string; readonly stato: string; readonly agente: string }[];
  readonly modifiche: readonly ModificaSessioneDto[];
}

/** Dove si impostano le opzioni di Claude (variabili d'ambiente): ognuno sovrascrive quelli prima. */
export type LivelloAmbienteDto = { readonly tipo: 'ailab' } | { readonly tipo: 'progetto'; readonly id: string } | { readonly tipo: 'sessione'; readonly id: string };

export interface OpzioneClaudeDto {
  readonly nome: string;
  readonly gruppo: string;
  readonly etichetta: string;
  readonly descrizione: string;
  readonly tipo: 'interruttore' | 'numero' | 'scelta' | 'testo';
  readonly acceso?: string;
  readonly spento?: string | null;
  readonly valori?: readonly string[];
  readonly minimo?: number;
  readonly massimo?: number;
  readonly predefinito?: string;
}

/** Valori: assente = eredita, testo = imposta, null = togli la variabile. */
export interface AmbienteDto {
  readonly catalogo: readonly OpzioneClaudeDto[];
  readonly valori: Readonly<Record<string, string | null>>;
  readonly ereditati: Readonly<Record<string, { readonly valore: string | null; readonly da: 'AI Lab' | 'progetto' }>>;
}

/** Una nota di progetto nell'elenco: il file (nella cartella .ailab/note) e la sua prima riga. */
export interface VoceNotaDto { readonly nome: string; readonly titolo: string }
export interface NotaDto { readonly testo: string; readonly versione: string }

export interface ContenutoDto {
  readonly percorso: string;
  readonly testo: string;
  readonly binario: boolean;
  readonly troppoGrande: boolean;
  /** Non è UTF-8 valido: si mostra, ma non si modifica. */
  readonly nonUtf8: boolean;
  /** Cartella assoluta da cui parte il percorso. */
  readonly cartella: string;
  /** Firma della versione letta: si rimanda al salvataggio. */
  readonly versione: string;
  readonly diff: string;
  readonly righeAggiunte: readonly number[];
  readonly righeModificate: readonly number[];
  readonly aggiunte: number;
  readonly rimozioni: number;
}

export interface CommitLogDto {
  readonly hash: string;
  readonly hashCorto: string;
  readonly titolo: string;
  readonly autore: string;
  readonly data: string;
  readonly riferimenti: readonly string[];
  readonly nonInviato: boolean;
  /** La sessione che l'ha fatto, solo se AI Lab lo sa: dal pannello Commit (ade) o da git commit nel registro dell'agente (registro). */
  readonly sessione?: { readonly id: string; readonly origine: 'ade' | 'registro' };
  readonly genitori: readonly string[];
  /** Il disegno del grafo per questa riga: colonna del nodo, tratti dalla cima al centro e dal centro al fondo. */
  readonly grafo: { readonly colonna: number; readonly sopra: readonly { da: number; a: number }[]; readonly sotto: readonly { da: number; a: number }[]; readonly larghezza: number };
}

export interface AgentiTrovatiDto { readonly claude: string | null; readonly codex: string | null; readonly shell: string | null; readonly node: string | null }

export interface RigaAttivitaDto { readonly idSessione: string; readonly turni: number | null; readonly durata: number | null; readonly token: number | null; readonly cacheLetta: number | null }

export interface AttivitaDto {
  readonly oggi: readonly RigaAttivitaDto[];
  readonly totale: { readonly turni: number; readonly durata: number; readonly token: number; readonly cacheLetta: number };
  readonly settimana: readonly { readonly giorno: string; readonly token: number }[];
  readonly perAgente: readonly { readonly agente: string; readonly sessioni: number; readonly token: number | null }[];
}

/** «chiudi-confermato»: l'utente ha già confermato di fermare le sessioni aperte. */
export interface EsameCartellaDto {
  readonly cartella: string;
  readonly nomeSuggerito: string;
  readonly git: { readonly ramoBase: string | null; readonly worktree: number } | null;
  readonly claude: { readonly istruzioni: boolean; readonly skill: number; readonly agenti: number };
  readonly codex: { readonly istruzioni: boolean };
}

export type ComandoFinestra = 'minimizza' | 'massimizza' | 'chiudi' | 'chiudi-confermato';

export const Canali = {
  progettiElenco: 'progetti:elenco',
  progettiAggiungi: 'progetti:aggiungi',
  progettiCrea: 'progetti:crea',
  progettiEsamina: 'progetti:esamina',
  progettiImpostazioni: 'progetti:impostazioni',
  progettiImposta: 'progetti:imposta',
  progettiTogli: 'progetti:togli',
  sessioniAgenti: 'sessioni:agenti',
  sessioniConversazioniEsterne: 'sessioni:conversazioni-esterne',
  sessioniRiprendiConversazione: 'sessioni:riprendi-conversazione',
  sessioniNascondiConversazione: 'sessioni:nascondi-conversazione',
  preferenzeLeggi: 'preferenze:leggi',
  preferenzeImposta: 'preferenze:imposta',
  sistemaScegliProgramma: 'sistema:scegli-programma',
  sistemaVersione: 'sistema:versione',
  aggiornamentiLeggi: 'aggiornamenti:leggi',
  estensioniElenco: 'estensioni:elenco',
  estensioniCarica: 'estensioni:carica',
  estensioniImposta: 'estensioni:imposta',
  estensioniTogli: 'estensioni:togli',
  estensioniRiavvia: 'estensioni:riavvia',
  estensioniStato: 'estensioni:stato',
  estensioniEsegui: 'estensioni:esegui',
  estensioniRispondi: 'estensioni:rispondi',
  aggiornamentiControlla: 'aggiornamenti:controlla',
  aggiornamentiInstalla: 'aggiornamenti:installa',
  sistemaSalvaImmagine: 'sistema:salva-immagine',
  sistemaLeggiImmagine: 'sistema:leggi-immagine',
  browserLimiti: 'browser:limiti',
  browserNaviga: 'browser:naviga',
  browserComando: 'browser:comando',
  browserStato: 'browser:stato',
  browserRichiesta: 'browser:richiesta',
  browserScheda: 'browser:scheda',
  browserConferma: 'browser:conferma',
  sessioniModelli: 'sessioni:modelli',
  progettiMostraCartella: 'progetti:mostra-cartella',
  sessioniElenco: 'sessioni:elenco',
  sessioniCrea: 'sessioni:crea',
  sessioniAvvia: 'sessioni:avvia',
  sessioniInterrompi: 'sessioni:interrompi',
  sessioniTogli: 'sessioni:togli',
  sessioniRinomina: 'sessioni:rinomina',
  sessioniNote: 'sessioni:note',
  sessioniScriviNote: 'sessioni:scrivi-note',
  sessioniFissa: 'sessioni:fissa',
  sessioniArchivia: 'sessioni:archivia',
  versioniCopie: 'versioni:copie',
  versioniCreaWorktree: 'versioni:crea-worktree',
  versioniRimuoviWorktree: 'versioni:rimuovi-worktree',
  consumiProgetto: 'consumi:progetto',
  consumiAttivita: 'consumi:attivita',
  harnessLeggi: 'harness:leggi',
  fileAlbero: 'file:albero',
  fileContenuto: 'file:contenuto',
  fileSalva: 'file:salva',
  noteElenco: 'note:elenco',
  noteLeggi: 'note:leggi',
  noteCrea: 'note:crea',
  noteSalva: 'note:salva',
  noteElimina: 'note:elimina',
  ambienteLeggi: 'ambiente:leggi',
  ambienteImposta: 'ambiente:imposta',
  versioniModifiche: 'versioni:modifiche',
  versioniCommit: 'versioni:commit',
  versioniAggiorna: 'versioni:aggiorna',
  versioniScarica: 'versioni:scarica',
  versioniRami: 'versioni:rami',
  versioniCambiaRamo: 'versioni:cambia-ramo',
  versioniRipristina: 'versioni:ripristina',
  versioniCronologia: 'versioni:cronologia',
  versioniFileCommit: 'versioni:file-commit',
  harnessAnteprima: 'harness:anteprima',
  harnessApri: 'harness:apri',
  consumiReport: 'consumi:report',
  consumiOggi: 'consumi:oggi',
  sistemaScegliCartella: 'sistema:scegli-cartella',
  finestraComando: 'finestra:comando',
  terminaleScrivi: 'terminale:scrivi',
  terminaleDimensiona: 'terminale:dimensiona',
  terminaleStorico: 'terminale:storico',
  chatInvia: 'chat:invia',
  chatRispondi: 'chat:rispondi',
  chatFerma: 'chat:ferma',
  chatStorico: 'chat:storico',
  chatAgente: 'chat:agente',
  chatImposta: 'chat:imposta',
  chatComandi: 'chat:comandi',
  chatFermaComando: 'chat:ferma-comando',
  chatUscitaComando: 'chat:uscita-comando',
  chatMcp: 'chat:mcp',
  chatAgisciMcp: 'chat:agisci-mcp',
  chatWorkflow: 'chat:workflow',
  chatAzzerata: 'chat:azzerata',
  margineElenco: 'margine:elenco',
  margineChiedi: 'margine:chiedi',
  margineRiprova: 'margine:riprova',
  margineTogliDomanda: 'margine:togli-domanda',
  margineRinomina: 'margine:rinomina',
  margineElimina: 'margine:elimina',
  margineLetta: 'margine:letta',
  /** dal processo principale al renderer */
  margineCambio: 'margine:cambio',
  /** dal processo principale al renderer */
  chatVoce: 'chat:voce',
  chatStato: 'chat:stato',
  chatInfo: 'chat:info',
  /** dal processo principale al renderer */
  terminaleDati: 'terminale:dati',
  sessioneCambiata: 'sessioni:cambiata',
  finestraMassimizzata: 'finestra:massimizzata',
  finestraChiusuraRichiesta: 'finestra:chiusura-richiesta',
  finestraNonSalvati: 'finestra:non-salvati',
  finestraFuoco: 'finestra:fuoco',
  finestraStacca: 'finestra:stacca',
  finestraRiporta: 'finestra:riporta',
  finestraSessioneTornata: 'finestra:sessione-tornata',
  aggiornamentiStato: 'aggiornamenti:stato',
  estensioniEvento: 'estensioni:evento',
  vaiASessione: 'sessioni:vai',
} as const;

export interface AdeApi {
  progetti: {
    elenco(): Promise<RispostaIpc<ProgettoDto[]>>;
    aggiungi(cartella: string, nome: string): Promise<RispostaIpc<ProgettoDto>>;
    /** Crea la cartella «nomeCartella» dentro «dove» (con git init se conGit) e la aggiunge come progetto. */
    crea(dove: string, nomeCartella: string, nome: string, conGit: boolean): Promise<RispostaIpc<{ progetto: ProgettoDto; avvisoGit?: string }>>;
    /** Cosa c'è nella cartella, prima di aggiungerla. */
    esamina(cartella: string): Promise<RispostaIpc<EsameCartellaDto>>;
    impostazioni(idProgetto: string): Promise<RispostaIpc<ImpostazioniDto>>;
    imposta(idProgetto: string, dati: DatiImpostazioniDto): Promise<RispostaIpc<ProgettoDto>>;
    togli(idProgetto: string): Promise<RispostaIpc<void>>;
    /** Apre la cartella del progetto in Esplora risorse. */
    mostraCartella(idProgetto: string): Promise<RispostaIpc<void>>;
  };
  sessioni: {
    elenco(): Promise<RispostaIpc<SessioneDto[]>>;
    /** modello undefined: quello del progetto. */
    /** nomeAutomatico: nome è provvisorio, e la sessione prenderà quello del primo messaggio. */
    crea(idProgetto: string, nome: string, agente: string, cartella?: string, modello?: string, argomenti?: string, nomeAutomatico?: boolean): Promise<RispostaIpc<SessioneDto>>;
    /** Quali agenti sono installati (nel PATH) su questo PC. */
    agenti(): Promise<RispostaIpc<AgentiTrovatiDto>>;
    /** I modelli da proporre per agente (alias che l'agente accetta). */
    modelli(): Promise<RispostaIpc<Readonly<Record<string, readonly string[]>>>>;
    /** daCapo: dopo SES_007, apre una conversazione nuova. */
    avvia(idSessione: string, colonne: number, righe: number, daCapo?: boolean): Promise<RispostaIpc<SessioneDto>>;
    interrompi(idSessione: string): Promise<RispostaIpc<void>>;
    /** Solo una sessione ferma: la toglie dall'elenco (SES_009 se è aperta). */
    togli(idSessione: string): Promise<RispostaIpc<void>>;
    /** Cambia il nome mostrato; la conversazione dell'agente non cambia. */
    rinomina(idSessione: string, nome: string): Promise<RispostaIpc<SessioneDto>>;
    /** Le note in Markdown della sessione (vuote se non ce ne sono). */
    note(idSessione: string): Promise<RispostaIpc<string>>;
    /** Salva le note della sessione; il testo vuoto le toglie. */
    scriviNote(idSessione: string, testo: string): Promise<RispostaIpc<void>>;
    /** Fissa la sessione in cima all'elenco del progetto, o la toglie dalle fissate. */
    fissa(idSessione: string, fissata: boolean): Promise<RispostaIpc<SessioneDto>>;
    /** Mette in archivio (o ne toglie) la sessione: non si cancella nulla. */
    archivia(idSessione: string, archiviata: boolean): Promise<RispostaIpc<SessioneDto>>;
    /** Conversazioni di Claude Code avviate fuori da AI Lab nelle cartelle del progetto. */
    conversazioniEsterne(idProgetto: string): Promise<RispostaIpc<ConversazioneEsternaDto[]>>;
    /** Porta una di quelle conversazioni in AI Lab, come sessione da riprendere. */
    riprendiConversazione(idProgetto: string, idConversazione: string, nome: string): Promise<RispostaIpc<SessioneDto>>;
    /** Elimina da AI Lab una conversazione trovata sul disco: il registro resta, AI Lab non la mostra più. */
    nascondiConversazione(idProgetto: string, idConversazione: string): Promise<RispostaIpc<void>>;
    suCambio(ascoltatore: (s: SessioneDto) => void): () => void;
    /** La notifica di Windows è stata cliccata: porta l'utente a quella sessione. */
    suVai(ascoltatore: (idSessione: string) => void): () => void;
  };
  versioni: {
    copie(idProgetto: string, dettaglio?: boolean): Promise<RispostaIpc<CopiaDto[]>>;
    /** partiDa vuoto: ramo di base; comando undefined: quello del progetto, '' nessuno. */
    creaWorktree(idProgetto: string, nome: string, ramo: string, partiDa?: string, copiaLocali?: boolean, comando?: string, daRemoto?: boolean): Promise<RispostaIpc<{ percorso: string; ramo: string; copiati: number; avvisoPreparazione?: string; avvisoRemoto?: string }>>;
    rimuoviWorktree(idProgetto: string, percorso: string, perdiModifiche?: boolean, eliminaRamo?: boolean): Promise<RispostaIpc<{ motivoRamo?: string }>>;
    modifiche(copia: BersaglioDto, giorno: string): Promise<RispostaIpc<ModificheDto>>;
    commit(copia: BersaglioDto, percorsi: string[], messaggio: string, correggi: boolean, invia: boolean): Promise<RispostaIpc<{ hash: string; inviato: boolean; motivoInvio?: string }>>;
    /** git pull --ff-only nella copia di lavoro. */
    aggiorna(copia: BersaglioDto): Promise<RispostaIpc<void>>;
    /** git fetch: aggiorna ciò che si sa del remoto, senza toccare rami locali e file. */
    scarica(copia: BersaglioDto): Promise<RispostaIpc<void>>;
    rami(copia: BersaglioDto): Promise<RispostaIpc<RamiDto>>;
    /** git switch: le modifiche in sospeso restano, o Git rifiuta. Un ramo che c'è solo sul remoto ne crea uno locale. */
    cambiaRamo(copia: BersaglioDto, ramo: string): Promise<RispostaIpc<void>>;
    /** Irreversibile: va chiesta conferma prima. */
    ripristina(copia: BersaglioDto, percorsi: string[]): Promise<RispostaIpc<void>>;
    cronologia(copia: BersaglioDto, limite: number, tutti?: boolean): Promise<RispostaIpc<{ radice: string; ramo: string; commit: CommitLogDto[] }>>;
    fileDelCommit(copia: BersaglioDto, hash: string): Promise<RispostaIpc<ModificaDto[]>>;
  };
  consumi: {
    report(idSessione: string, giorno: string): Promise<RispostaIpc<ReportDto>>;
    oggi(giorno: string): Promise<RispostaIpc<ConsumiOggiDto>>;
    progetto(idProgetto: string, giorno: string): Promise<RispostaIpc<ConsumiProgettoDto>>;
    attivita(idProgetto: string, giorno: string): Promise<RispostaIpc<AttivitaDto>>;
  };
  /** Le note di un progetto: file Markdown in .ailab/note nella cartella principale, che vanno in commit con il resto. */
  note: {
    elenco(idProgetto: string): Promise<RispostaIpc<VoceNotaDto[]>>;
    leggi(idProgetto: string, nome: string): Promise<RispostaIpc<NotaDto>>;
    /** Crea la nota col titolo come prima riga; il nome del file viene dal titolo. */
    crea(idProgetto: string, titolo: string): Promise<RispostaIpc<{ nome: string }>>;
    /** Rifiutato (NOT_005) se sul disco non è più la versione letta. */
    salva(idProgetto: string, nome: string, testo: string, versione: string): Promise<RispostaIpc<{ versione: string }>>;
    elimina(idProgetto: string, nome: string): Promise<RispostaIpc<void>>;
  };
  file: {
    albero(idSessione: string, sottocartella: string): Promise<RispostaIpc<{ radice: string; voci: { nome: string; cartella: boolean }[] }>>;
    contenuto(copia: BersaglioDto, percorso: string, dallaRadice: boolean): Promise<RispostaIpc<ContenutoDto>>;
    /** Salva un file esistente; rifiutato (FIL_004) se sul disco non è più la versione letta. */
    salva(copia: BersaglioDto, percorso: string, dallaRadice: boolean, testo: string, versione: string): Promise<RispostaIpc<{ versione: string }>>;
  };
  ambiente: {
    leggi(livello: LivelloAmbienteDto): Promise<RispostaIpc<AmbienteDto>>;
    /** Sostituisce i valori del livello; AMB_001 se una variabile o un valore non va. */
    imposta(livello: LivelloAmbienteDto, valori: Record<string, string | null>): Promise<RispostaIpc<AmbienteDto>>;
  };
  harness: {
    leggi(idProgetto: string, agente: string): Promise<RispostaIpc<HarnessDto>>;
    anteprima(idProgetto: string, agente: string, percorso: string): Promise<RispostaIpc<string>>;
    /** Apre il file con il programma predefinito, o lo mostra in Esplora risorse. */
    apri(idProgetto: string, agente: string, percorso: string, modo: 'file' | 'cartella'): Promise<RispostaIpc<void>>;
  };
  preferenze: {
    leggi(): Promise<RispostaIpc<PreferenzeDto>>;
    /** Valore vuoto: torna al predefinito. PRF_002 se non valido, PRF_003 se il programma non esiste. */
    imposta(chiave: ChiavePreferenzaDto, valore: string): Promise<RispostaIpc<PreferenzeDto>>;
  };
  sistema: {
    /** La lingua in uso all'apertura della finestra (poi la porta PreferenzeDto.linguaEffettiva). */
    readonly linguaIniziale: LinguaDto;
    /** Finestra di Windows per scegliere una cartella; senza titolo, quello per i progetti. */
    scegliCartella(titolo?: string): Promise<string | null>;
    /** Finestra di Windows per scegliere un programma (.exe, .cmd, .bat). */
    scegliProgramma(titolo: string): Promise<string | null>;
    /** Versione di AI Lab. */
    versione(): Promise<string>;
    /** Salva un'immagine incollata in un file temporaneo e ne restituisce il percorso (null se il tipo o la misura non vanno). */
    salvaImmagine(dati: Uint8Array, tipo: string): Promise<string | null>;
    /** Percorso su disco di un file trascinato nella finestra. */
    percorsoFile(file: File): string;
    /** Un'immagine su disco come data URL, per l'anteprima (percorso assoluto o relativo alla cartella; null se non è un'immagine o non si legge). */
    leggiImmagine(percorso: string, cartella: string): Promise<{ url: string; percorso: string } | null>;
    finestra(comando: ComandoFinestra): void;
    /** Riporta la tastiera alla finestra di AI Lab quando l'ha presa una vista nativa (il browser della sessione). */
    riprendiFuoco(): void;
    suMassimizzata(ascoltatore: (massimizzata: boolean) => void): () => void;
    /** La finestra sta per chiudersi con sessioni aperte: va chiesta conferma. */
    /** altreNonSalvati: file non salvati nelle finestre staccate (solo per la principale, che chiudendosi chiude anche quelle). */
    /** vive: processi delle sessioni ancora vivi (0 per la staccata, che chiudendosi non ferma nulla). */
    suChiusuraRichiesta(ascoltatore: (altreNonSalvati: number, vive: number) => void): () => void;
    /** Quanti file hanno modifiche non salvate: se non sono zero, la chiusura chiede conferma. */
    nonSalvati(quanti: number): void;
    /** Mostra la sessione in una finestra tutta sua (o porta davanti quella che la mostra già). */
    stacca(idSessione: string): void;
    /** Chiude la finestra della sessione: torna fra le schede della principale. */
    riporta(idSessione: string): void;
    /** Una sessione staccata è tornata (la sua finestra si è chiusa): la principale la rimostra. */
    suSessioneTornata(ascoltatore: (idSessione: string) => void): () => void;
  };
  estensioni: {
    elenco(): Promise<RispostaIpc<EstensioneDto[]>>;
    /** Carica un'estensione da una cartella (modalità sviluppo). Parte solo dopo imposta(id, { fidata: true }). */
    carica(cartella: string): Promise<RispostaIpc<EstensioneDto>>;
    imposta(id: string, scelta: { accesa?: boolean; fidata?: boolean }): Promise<RispostaIpc<void>>;
    /** Toglie un'estensione caricata da una cartella; la cartella resta. */
    togli(cartella: string): Promise<RispostaIpc<void>>;
    /** Rilegge le estensioni e riavvia il loro processo. */
    riavvia(): Promise<RispostaIpc<void>>;
    /** Voci di stato, domande aperte e registro, per una finestra appena aperta. */
    stato(): Promise<StatoEstensioniDto>;
    esegui(comando: string): Promise<EsitoComandoEstensioneDto>;
    /** La risposta a una domanda: la scelta del messaggio (testo) o l'indice della voce; null se chiusa. */
    rispondi(richiesta: number, valore: string | number | null): void;
    suEvento(ascoltatore: (evento: EventoEstensioniDto) => void): () => void;
  };
  aggiornamenti: {
    leggi(): Promise<StatoAggiornamentoDto>;
    /** Guarda subito se c'è una versione nuova; se c'è, comincia a scaricarla. */
    controlla(): Promise<StatoAggiornamentoDto>;
    /** Chiude AI Lab e installa la versione già scaricata; le sessioni riprendono alla riapertura. */
    installa(): void;
    suStato(ascoltatore: (stato: StatoAggiornamentoDto) => void): () => void;
  };
  browser: {
    /** Dove disegnare il browser della sessione nella finestra; null lo nasconde. */
    limiti(idSessione: string, limiti: LimitiDto | null): void;
    naviga(idSessione: string, indirizzo: string): void;
    comando(idSessione: string, comando: ComandoBrowser): void;
    scheda(idSessione: string, azione: AzioneScheda, idScheda?: number): void;
    /** La risposta della persona a un gesto dell'agente che chiedeva consenso. */
    conferma(idSessione: string, idConferma: number, consenti: boolean): void;
    suStato(ascoltatore: (idSessione: string, stato: StatoBrowserDto) => void): () => void;
    /** Un agente ha usato il browser della sessione: il pannello va mostrato. */
    suRichiesta(ascoltatore: (idSessione: string) => void): () => void;
  };
  chat: {
    /** Manda un messaggio, con le immagini allegate; false se la sessione non è aperta in chat. */
    invia(idSessione: string, testo: string, immagini?: readonly ImmagineChatDto[]): Promise<boolean>;
    /** Cambia modalità dei permessi, modello o effort: vale da subito; il risultato arriva con suInfo, un rifiuto come avviso. */
    imposta(idSessione: string, cambio: CambioChatDto): void;
    /** I comandi con la barra che la sessione accetta (vuoto se non è aperta). */
    comandi(idSessione: string): Promise<ComandoChatDto[]>;
    /** Ferma un comando di shell in background. */
    fermaComando(idSessione: string, idComando: string): void;
    /** La fine dell'uscita di un comando in background; null se non si trova più. */
    uscitaComando(idSessione: string, idComando: string): Promise<string | null>;
    /** Lo stato dei server MCP, chiesto ora a Claude Code; null se la sessione non è aperta in chat. */
    mcp(idSessione: string): Promise<readonly ServerMcpChatDto[] | null>;
    /** Riconnette, attiva o disattiva un server MCP (attivo o no resta per la cartella della sessione). */
    agisciMcp(idSessione: string, nome: string, azione: AzioneMcpChatDto): Promise<EsitoMcpChatDto>;
    /** Ciò che Claude Code ha salvato di una corsa di workflow; null se non c'è ancora. */
    workflow(idSessione: string, idCorsa: string): Promise<DettaglioWorkflowChatDto | null>;
    rispondi(idSessione: string, idVoce: string, risposta: RispostaChatDto): void;
    /** Interrompe il turno in corso; la sessione resta aperta. */
    ferma(idSessione: string): void;
    /** Le voci della sessione; per una sessione ferma, quelle rilette dal registro della conversazione. */
    storico(idSessione: string): Promise<{ voci: VoceChatDto[]; occupato: boolean; inSfondo: number; comandi: ComandoSfondoChatDto[]; compatta: boolean; info: InfoChatDto | null }>;
    /** I passi di un subagent o di un agente di workflow. Da qui in poi quelli nuovi del subagent arrivano con suVoce (padre = il suo strumento). */
    agente(idSessione: string, rif: RifAgenteChatDto): Promise<VoceChatDto[]>;
    /** padre: vuoto per la conversazione, altrimenti lo strumento del subagent di cui la voce è un passo. */
    suVoce(ascoltatore: (idSessione: string, voce: VoceChatDto, padre: string) => void): () => void;
    suStato(ascoltatore: (idSessione: string, stato: StatoChatDto) => void): () => void;
    /** Modello, effort, contesto, account e consumi: arrivano quando Claude Code li dice e a ogni cambiamento. */
    suInfo(ascoltatore: (idSessione: string, info: InfoChatDto) => void): () => void;
    /** La conversazione è ricominciata da capo (/clear): le voci si rileggono. */
    suAzzerata(ascoltatore: (idSessione: string) => void): () => void;
  };
  /** Le chat a margine (/btw) di una sessione: Claude risponde guardando la conversazione, anche a turno in corso, senza entrarci. Una domanda per volta. */
  margine: {
    elenco(idSessione: string): Promise<ChatMargineDto[]>;
    /** idChat null: apre una chat nuova. Restituisce l'id della chat; null se non è partita (domanda vuota, chat eliminata). */
    chiedi(idSessione: string, idChat: string | null, domanda: string): Promise<string | null>;
    riprova(idSessione: string, idChat: string, idDomanda: string): void;
    /** Toglie una domanda ancora in fila; se era l'unica, anche la chat. */
    togliDomanda(idSessione: string, idChat: string, idDomanda: string): void;
    rinomina(idSessione: string, idChat: string, titolo: string): void;
    elimina(idSessione: string, idChat: string): void;
    letta(idSessione: string, idChat: string): void;
    /** chat null: eliminata. */
    suCambio(ascoltatore: (idSessione: string, idChat: string, chat: ChatMargineDto | null) => void): () => void;
  };
  terminale: {
    scrivi(idSessione: string, dati: string): void;
    dimensiona(idSessione: string, colonne: number, righe: number): void;
    storico(idSessione: string): Promise<string>;
    suDati(ascoltatore: (idSessione: string, dati: string) => void): () => void;
  };
}
