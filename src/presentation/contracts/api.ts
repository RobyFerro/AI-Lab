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
  readonly terminale: TerminaleDto;
}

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

export type ChiavePreferenzaDto = 'percorso.claude' | 'percorso.codex' | 'percorso.shell' | 'notifiche' | 'lingua' | `terminale.${keyof TerminaleDto}`;

export interface ImpostazioniDto {
  readonly progetto: ProgettoDto;
  readonly ramoBase: string | null;
  readonly cartellaWorktree: string;
  readonly fileDaCopiare: readonly string[];
  readonly haWorktreeInclude: boolean;
  readonly rami: readonly string[];
  readonly ramiRemoti: readonly string[];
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
}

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

export interface ModificheDto {
  readonly radice: string;
  readonly ramo: string;
  readonly avanti: number;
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
  ambienteLeggi: 'ambiente:leggi',
  ambienteImposta: 'ambiente:imposta',
  versioniModifiche: 'versioni:modifiche',
  versioniCommit: 'versioni:commit',
  versioniAggiorna: 'versioni:aggiorna',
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
  /** dal processo principale al renderer */
  terminaleDati: 'terminale:dati',
  sessioneCambiata: 'sessioni:cambiata',
  finestraMassimizzata: 'finestra:massimizzata',
  finestraChiusuraRichiesta: 'finestra:chiusura-richiesta',
  finestraNonSalvati: 'finestra:non-salvati',
  finestraFuoco: 'finestra:fuoco',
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
    crea(idProgetto: string, nome: string, agente: string, cartella?: string, modello?: string, argomenti?: string): Promise<RispostaIpc<SessioneDto>>;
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
    scegliCartella(): Promise<string | null>;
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
    suChiusuraRichiesta(ascoltatore: () => void): () => void;
    /** Quanti file hanno modifiche non salvate: se non sono zero, la chiusura chiede conferma. */
    nonSalvati(quanti: number): void;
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
  terminale: {
    scrivi(idSessione: string, dati: string): void;
    dimensiona(idSessione: string, colonne: number, righe: number): void;
    storico(idSessione: string): Promise<string>;
    suDati(ascoltatore: (idSessione: string, dati: string) => void): () => void;
  };
}
