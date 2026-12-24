import { closeSync, existsSync, openSync, readdirSync, readFileSync, readSync, statSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { basename, dirname, isAbsolute, join, resolve } from 'node:path';
import { StringDecoder } from 'node:string_decoder';
import type { AzioneMcpChat, CambioChat, CambioSessioneChat, ComandoChat, ComandoSfondoChat, ConsumiModelloChat, ConsumiSessioneChat, DettaglioWorkflowChat, DomandaMargineChat, EsitoMargineChat, EsitoMcpChat, IChat, ImmagineChat, InfoChat, LimiteChat, ModelloChat, OrigineChat, RifAgenteChat, RispostaChat, ServerMcpChat, StatoChat, VoceChat } from '../../../application/Sessioni/IChat';
import { nomeModello } from '../../../domain/Consumi/Policies/Finestra';
import type { EventoAgente } from '../../../domain/Sessioni/Policies/CicloStato';
import { ATTESA_DOMANDA, ATTESA_PERMESSO } from '../../../application/Sessioni/IAvviatoreAgenti';
import { cartellaClaude } from '../../Common/CartelleAgenti';
import { nomeCartellaRegistri } from '../../Consumi/LettoreConversazioniClaude';
import { lanciaClaude, type LanciaPilota, type ProcessoPilota } from '../Agenti/PilotaBrowser';
import { attivitaDaStatoWorkflow, dettaglioDaStatoWorkflow, domandeDa, dettaglioStrumento, RIFIUTO_SENZA_MOTIVO, rifiutoConMotivo, sintesiStrumento, TrascrizioneChat, type Miniatura } from './TrascrizioneChat';
import { dettaglioSulFile } from './ModificheChat';

/**
 * Le opzioni che fanno di Claude Code il motore di una chat: messaggi in ingresso e in uscita come righe JSON,
 * il testo a pezzi mentre arriva, e le richieste di permesso girate ad AI Lab (stdio) invece che negate.
 * Vanno davanti a quelle della sessione (--resume/--session-id, --settings, --mcp-config, --model, argomenti dell'utente).
 */
export const ARGOMENTI_CHAT: readonly string[] = ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--include-partial-messages', '--permission-prompt-tool', 'stdio'];

/** Quanto della fine del registro si rilegge per lo storico: i registri arrivano a centinaia di MB. */
const CODA_REGISTRO = 2 * 1024 * 1024;
/**
 * Le righe pesanti (un messaggio con un'immagine, e la copia che Claude Code ne tiene accanto) non contano nella misura:
 * altrimenti un paio di immagini basterebbero a lasciare fuori tutto il resto. Si allarga la lettura finché c'è abbastanza conversazione.
 */
const RIGA_PESANTE = 64 * 1024;
const MAX_CODA_REGISTRO = 48 * 1024 * 1024;
/** Ogni quanto si consegna all'interfaccia il testo che arriva a pezzi. */
const INTERVALLO_FLUSSO_MS = 50;
/** Ogni quanto si consegna l'avanzamento di un subagent o di un workflow: Claude Code lo racconta molte volte al secondo. */
const INTERVALLO_AVANZAMENTO_MS = 300;
/** A turno concluso, i lavori in background tengono la sessione «al lavoro»: un segnale ogni tanto, non a ogni passo. */
const INTERVALLO_SEGNO_MS = 2_000;
/** Finiti i lavori in background Claude Code di solito riparte da solo per dire com'è andata: se non lo fa, il turno è concluso. */
const ATTESA_FINE_MS = 2_500;
/** Dopo un «result» con altri messaggi ancora in conto: quanto aspettare che parta il loro turno prima di darli per assorbiti. */
const ATTESA_CODA_MS = 3_000;

/** La forma degli identificativi di Claude Code (sessioni, agenti, corse di workflow): con questi si compongono percorsi. */
const ID = /^[A-Za-z0-9_-]{1,120}$/;
/**
 * I registri degli agenti pesano: ogni passo porta con sé allegati di servizio (centinaia di KB per una sola lettura).
 * Si leggono a blocchi tenendo solo i messaggi, e a ogni rilettura solo ciò che si è aggiunto.
 */
const BLOCCO_LETTURA = 1024 * 1024;
const MAX_REGISTRO_AGENTE = 64 * 1024 * 1024;
const MAX_RIGA_AGENTE = 4 * 1024 * 1024;
const MAX_LETTORI = 6;
const MAX_STATO_WORKFLOW = 8 * 1024 * 1024;

/** La richiesta con cui AI Lab si presenta: la risposta dice l'account, i modelli e i comandi. */
const ID_PRESENTAZIONE = 'ailab-init';
/** I cambi chiesti dall'utente (modalità, modello, effort): id = prefisso + numero. */
const PREFISSO_CAMBIO = 'ailab-imposta-';
/** Le modalità dei permessi che si possono scegliere a sessione aperta. Senza permessi (bypassPermissions) si entra solo dall'avvio. */
export const MODALITA_CHAT: readonly string[] = ['default', 'acceptEdits', 'plan', 'auto', 'dontAsk'];
const MAX_COMANDI = 400;
const MAX_MODELLI = 60;
/** Le immagini di un messaggio: quante, e quanto pesa ognuna in base64 (il limite di Claude è 5 MB di byte). */
export const MAX_IMMAGINI_MESSAGGIO = 10;
export const MAX_BASE64_IMMAGINE = 7 * 1024 * 1024;
const TIPI_IMMAGINE: readonly string[] = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];
/** Quanto della fine dell'uscita di un comando in background si mostra. */
const CODA_USCITA = 32 * 1024;
/** Le richieste di cui qualcuno aspetta la risposta (i server MCP): id = prefisso + numero. */
const PREFISSO_ATTESA = 'ailab-attendi-';
const MAX_MCP = 200;
/** L'elenco dei server arriva presto; collegarne uno può chiedere decine di secondi (un server lento ad avviarsi). */
const TEMPO_MCP_MS = 15_000;
const TEMPO_AZIONE_MCP_MS = 90_000;
/** Una domanda a margine di norma risponde in un secondo; con un contesto grande può metterci di più. */
const TEMPO_MARGINE_MS = 120_000;
/** Le letture per la barra informativa: id = prefisso + cosa + '-' + numero. */
const PREFISSO_LETTURA = 'ailab-leggi-';
type Lettura = 'impostazioni' | 'contesto' | 'consumi';
const SOTTOTIPO: Readonly<Record<Lettura, string>> = { impostazioni: 'get_settings', contesto: 'get_context_usage', consumi: 'get_usage' };
/** I consumi sono dell'account e leggerli costa qualche secondo: al più una volta al minuto. */
const INTERVALLO_CONSUMI_MS = 60_000;
/**
 * L'account si rilegge con una seconda initialize, a fine turno: ccswap lo cambia anche a sessione aperta, e Claude Code
 * se ne accorge alla chiamata successiva, non prima (provato: riletto prima del messaggio dice ancora quello vecchio).
 * Rifarla non cambia modello, modalità né effort (provato), e risponde senza chiamate in rete.
 */
const PREFISSO_ACCOUNT = 'ailab-account-';
/** A turno in corso il contesto si rilegge al più ogni tanto. */
const INTERVALLO_CONTESTO_MS = 10_000;
interface Soglie { readonly attenzione: number; readonly critico: number }
const SOGLIE: Soglie = { attenzione: 75, critico: 90 };
const ORDINE: Readonly<Record<LimiteChat['tipo'], number>> = { sessione: 0, settimana: 1, modello: 2 };

// Le risposte di Claude Code non sono documentate: ogni campo si legge col suo tipo o non si legge.
const oggetto = (x: unknown): Record<string, unknown> => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : {});
const testo = (x: unknown, massimo = 200): string => (typeof x === 'string' ? x.slice(0, massimo) : '');
const numero = (x: unknown): number | undefined => (typeof x === 'number' && Number.isFinite(x) ? x : undefined);

/** Che cosa vuol dire «sempre» per una richiesta di permesso: dipende da ciò che Claude Code propone per non chiedere più. */
function sempreDa(suggerimenti: unknown): '' | 'regola' | 'modifiche' | 'altro' {
  const s = Array.isArray(suggerimenti) ? suggerimenti.map(oggetto) : [];
  if (s.length === 0) return '';
  if (s.every((x) => x['type'] === 'addRules')) return 'regola';
  if (s.every((x) => x['type'] === 'setMode' && x['mode'] === 'acceptEdits')) return 'modifiche';
  return 'altro';
}

/** Un limite nelle unità di AI Lab: percento intero 0–100 e istante ISO, da qualunque forma arrivi. */
function limite(tipo: LimiteChat['tipo'], nome: string, percentuale: number, scadeMs: number, soglie: Soglie): LimiteChat {
  const percento = Math.max(0, Math.min(100, Math.round(percentuale)));
  const scade = Number.isFinite(scadeMs) && scadeMs > 0 && scadeMs < 8.64e15 ? new Date(scadeMs).toISOString() : null;
  return { tipo, nome, percento, scade, gravita: percento >= soglie.critico ? 'critico' : percento >= soglie.attenzione ? 'attenzione' : 'normale' };
}

/** I limiti dalla risposta di get_usage (percento e data ISO): se ne prendono percentuale, scadenza e nome, il resto si lascia. */
export function limitiDaConsumi(risposta: Record<string, unknown>): { limiti: LimiteChat[]; soglie: Soglie } {
  const rl = oggetto(risposta['rate_limits']);
  const m = oggetto(rl['meter']);
  const soglie = { attenzione: numero(m['warning']) ?? SOGLIE.attenzione, critico: numero(m['critical']) ?? SOGLIE.critico };
  const limiti: LimiteChat[] = [];
  for (const v of Array.isArray(rl['limits']) ? rl['limits'] : []) {
    const o = oggetto(v);
    const valore = numero(o['percent_precise']) ?? numero(o['percent']);
    const tipo = o['kind'] === 'session' ? 'sessione' : o['kind'] === 'weekly_all' ? 'settimana' : o['kind'] === 'weekly_scoped' ? 'modello' : undefined;
    if (valore === undefined || !tipo) continue;
    const ambito = oggetto(o['scope']);
    const nome = tipo === 'modello' ? testo(oggetto(ambito['model'])['display_name'], 40) || testo(oggetto(ambito['surface'])['display_name'], 40) || testo(o['scope_key'], 40) : '';
    if (tipo === 'modello' && !nome) continue;
    limiti.push(limite(tipo, nome, valore, Date.parse(testo(o['resets_at'])), soglie));
  }
  return { limiti, soglie };
}

/**
 * I consumi della conversazione dalla fine di un turno: modelUsage è per modello e cumulativo, anche dopo una ripresa
 * (provato con Claude Code 2.1.353 il 2026-12-21: gli stessi numeri di get_usage.session). undefined se non ci sono.
 */
export function consumiDaRisultato(m: Record<string, unknown>): ConsumiSessioneChat | undefined {
  const uso = oggetto(m['modelUsage']);
  const modelli: ConsumiModelloChat[] = [];
  for (const [modello, v] of Object.entries(uso).slice(0, 20)) {
    const o = oggetto(v);
    const n = (k: string) => Math.max(0, numero(o[k]) ?? 0);
    modelli.push({ modello: modello.slice(0, 80), ingresso: n('inputTokens'), uscita: n('outputTokens'), cacheLetta: n('cacheReadInputTokens'), cacheScritta: n('cacheCreationInputTokens'), costo: n('costUSD') });
  }
  if (!modelli.length) return undefined;
  const totale = numero(m['total_cost_usd']);
  return { modelli, costo: totale !== undefined && totale >= 0 ? totale : modelli.reduce((a, x) => a + x.costo, 0) };
}

/** Le finestre di 5 ore e 7 giorni che accompagnano ogni chiamata (frazione 0–1 e secondi). Il limite per modello qui ha una chiave opaca: si aggiorna solo da get_usage. */
export function limitiDaEvento(info: Record<string, unknown>, soglie: Soglie = SOGLIE): LimiteChat[] {
  const finestre = oggetto(info['unifiedWindows']);
  const out: LimiteChat[] = [];
  for (const [chiave, tipo] of [['five_hour', 'sessione'], ['seven_day', 'settimana']] as const) {
    const o = oggetto(finestre[chiave]);
    const frazione = numero(o['utilization']);
    if (frazione !== undefined) out.push(limite(tipo, '', frazione * 100, (numero(o['resetsAt']) ?? NaN) * 1000, soglie));
  }
  return out;
}

/**
 * Il registro di Claude Code di una conversazione. Di norma sta sotto la cartella della sessione; se Claude è entrato in un
 * altro worktree il registro si è spostato con lui, e si cerca per id fra tutte le cartelle.
 */
export function percorsoRegistro(cartella: string, idConversazione: string, env: Readonly<Record<string, string | undefined>> = process.env): string {
  const radice = join(cartellaClaude(env as NodeJS.ProcessEnv), 'projects'), nome = idConversazione + '.jsonl';
  const atteso = join(radice, nomeCartellaRegistri(cartella), nome);
  if (existsSync(atteso)) return atteso;
  try { return readdirSync(radice).map((d) => join(radice, d, nome)).find((f) => existsSync(f)) ?? atteso; } catch { return atteso; }
}

/** Quante volte, e dopo quanto, si ritenta un avvio che Claude Code rifiuta per un motivo passeggero. */
const ATTESE_RITENTATIVO_MS: readonly number[] = [2000, 6000];

/** Un «result» senza alcun turno, scritto prima di uscire: Claude Code non è partito, o non ha ripreso la conversazione. */
function avvioRifiutato(m: Record<string, unknown>): boolean {
  return m['type'] === 'result' && m['is_error'] === true && (typeof m['startup_failure_reason'] === 'string' || m['resume_failed'] === true);
}

/** Perché un «result» non è riuscito, con le parole di Claude Code: il sottotipo da solo («error_during_execution») non dice nulla. */
function motivoErrore(m: Record<string, unknown>): string {
  if (typeof m['result'] === 'string' && m['result']) return m['result'];
  const errori = Array.isArray(m['errors']) ? m['errors'].filter((e): e is string => typeof e === 'string' && e.trim() !== '') : [];
  return errori.length ? errori.map((e) => e.trim().replace(/^Error: /, '')).join('\n').slice(0, 2000) : String(m['subtype'] ?? '');
}

/** Le righe della fine di un registro (la prima, tagliata a metà, si scarta). Vuoto se il file non c'è. */
export function leggiCodaRegistro(percorso: string, massimo = CODA_REGISTRO, tetto = MAX_CODA_REGISTRO): string[] {
  let fd: number | undefined;
  try {
    const size = statSync(percorso).size;
    fd = openSync(percorso, 'r');
    for (let n = Math.min(size, massimo); ; n = Math.min(size, n * 2)) {
      const buf = Buffer.alloc(n);
      const letti = readSync(fd, buf, 0, n, size - n);
      let t = buf.subarray(0, letti).toString('utf8');
      if (size > n) t = t.slice(t.indexOf('\n') + 1);
      const righe = t.split('\n').filter((r) => r.trim());
      const leggere = righe.reduce((somma, r) => (r.length > RIGA_PESANTE ? somma : somma + r.length), 0);
      if (n >= size || n >= tetto || leggere >= massimo / 2) return righe;
    }
  } catch {
    return [];
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
}

/** La fine di un file di testo; null se non si legge. */
function leggiCoda(percorso: string, massimo: number): string | null {
  let fd: number | undefined;
  try {
    const size = statSync(percorso).size;
    const n = Math.min(size, massimo);
    fd = openSync(percorso, 'r');
    const buf = Buffer.alloc(n);
    const t = buf.subarray(0, readSync(fd, buf, 0, n, size - n)).toString('utf8');
    return size > n ? '…' + t.slice(t.indexOf('\n')) : t;
  } catch {
    return null;
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
}

/** cartellaAgenti: la cartella che Claude Code tiene accanto al registro (stesso nome, senza .jsonl), con subagent e workflow. */
export function storicoDaRegistro(righe: readonly string[], cartellaAgenti = '', miniatura?: Miniatura): VoceChat[] {
  const t = new TrascrizioneChat(undefined, '', undefined, miniatura);
  for (const r of righe) {
    let m: unknown;
    try { m = JSON.parse(r); } catch { continue; }
    if (m && typeof m === 'object') t.riga(m as Record<string, unknown>, true);
  }
  t.chiudiAperti();
  return cartellaAgenti ? t.elenco().map((v) => conWorkflowSalvato(v, cartellaAgenti)) : t.elenco();
}

/** Di un workflow il registro dice solo che è partito: com'è andato sta nel file che Claude Code gli tiene accanto. */
function conWorkflowSalvato(v: VoceChat, cartellaAgenti: string): VoceChat {
  if (v.tipo !== 'strumento' || v.attivita?.tipo !== 'workflow' || !ID.test(v.attivita.rif)) return v;
  try {
    const f = join(cartellaAgenti, 'workflows', v.attivita.rif + '.json');
    if (statSync(f).size > MAX_STATO_WORKFLOW) return v;
    return { ...v, attivita: attivitaDaStatoWorkflow(v.attivita, JSON.parse(readFileSync(f, 'utf8'))) };
  } catch {
    return v;
  }
}

/** Una riga del registro di un agente, se è un messaggio. Allegati e richieste di servizio si scartano prima di leggerli. */
function messaggioDiRegistro(r: string): Record<string, unknown> | undefined {
  if (!r || r.length > MAX_RIGA_AGENTE) return undefined;
  const testa = r.slice(0, 300);
  if (testa.includes('"attachment":') || /^\{"type":"(?!user"|assistant")/.test(testa)) return undefined;
  try {
    const m = JSON.parse(r) as Record<string, unknown> | null;
    return m && typeof m === 'object' && (m['type'] === 'user' || m['type'] === 'assistant') ? m : undefined;
  } catch {
    return undefined;
  }
}

/** Un registro di agente già letto fin qui: alla prossima lettura si aggiunge solo il nuovo. */
interface Lettore { letti: number; resto: string; aMeta: boolean; readonly decodifica: StringDecoder; readonly trascrizione: TrascrizioneChat }

/** Oltre questa misura un file non si rilegge per mostrare una modifica: resta la forma senza numeri di riga. */
const MAX_FILE_MODIFICA = 2 * 1024 * 1024;
/** Il file com'è adesso: undefined se non c'è, null se non si può o non conviene leggerlo. */
export type LeggiFile = (percorso: string) => Promise<string | undefined | null>;
async function leggiFileDaModificare(percorso: string): Promise<string | undefined | null> {
  try {
    const s = await stat(percorso);
    if (!s.isFile() || s.size > MAX_FILE_MODIFICA) return null;
    const t = await readFile(percorso, 'utf8');
    return t.includes(String.fromCharCode(0)) ? null : t;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === 'ENOENT' ? undefined : null;
  }
}

interface InSospeso { readonly strumento: string; readonly input: Record<string, unknown>; readonly suggerimenti: unknown }
interface Conversazione {
  processo?: ProcessoPilota;
  /** Cambia quando la conversazione ricomincia da capo (/clear). */
  trascrizione: TrascrizioneChat;
  /** La conversazione di Claude Code a cui il processo sta lavorando; vuoto se non si sa. */
  idConversazione: string;
  /** I comandi con la barra che Claude Code accetta, e quelli che dichiara solo per il terminale. */
  comandi: ComandoChat[];
  soloTerminale: ReadonlySet<string>;
  /** I comandi di shell in background, come li elenca Claude Code. */
  sfondo: { readonly id: string; readonly descrizione: string; readonly avviatoIl: string }[];
  /** Dove Claude Code scrive l'uscita dei comandi in background (per id del lavoro): non esce da qui. */
  readonly uscite: Map<string, string>;
  compatta: boolean;
  /** I cambi chiesti e non ancora confermati (per id della richiesta), con ciò che c'era prima: se Claude Code rifiuta, torna quello. */
  readonly cambi: Map<string, { readonly cambio: CambioChat; readonly prima: string }>;
  /** Le richieste di cui si aspetta la risposta, per id. */
  readonly attese: Map<string, (esito: EsitoAttesa) => void>;
  /** I server MCP come li ha detti Claude Code l'ultima volta. */
  mcp: ServerMcpChat[];
  readonly inSospeso: Map<string, InSospeso>;
  /** Messaggi mandati e non ancora conclusi (Claude Code li mette in coda). */
  turni: number;
  /** Fermata dall'utente: l'esito «non riuscito» del turno non è un errore da mostrare. */
  fermata: boolean;
  richieste: number;
  /** Ciò che Claude Code ha detto di sé: solo i campi della barra, mai le risposte intere (le impostazioni portano l'ambiente). */
  readonly dati: DatiProcesso;
  readonly chieste: Set<Lettura>;
  /** Letture a cui Claude Code ha risposto con un errore: non si richiedono più, il dato non si mostra. */
  readonly nonServite: Set<Lettura>;
  contestoChiesto: number;
  annunciata: string;
  /** La cartella accanto al registro della conversazione, dove Claude Code tiene i registri di subagent e workflow. Vuota se non si sa. */
  base: string;
  /** La cartella in cui lavora la sessione: da lì si risolvono i percorsi non assoluti. */
  readonly cartella: string;
  /** Lavori che continuano in background (li conta Claude Code). */
  inSfondo: number;
  /** È in corso un turno partito da solo: Claude Code riprende quando un lavoro in background finisce. */
  daSolo: boolean;
  /** Lo strumento del subagent che l'interfaccia sta guardando: i suoi passi le arrivano man mano. */
  guardato: string;
  /** Gli strumenti con un lavoro già consegnati una volta: i loro avanzamenti possono aspettare. */
  readonly avanzano: Set<string>;
  segnoSfondo: number;
  attesaFine?: ReturnType<typeof setTimeout>;
  /** Cresce a ogni segno di un turno che parte (init, «requesting», un messaggio di Claude). */
  segnoTurno: number;
  attesaCoda?: ReturnType<typeof setTimeout>;
  /** Se una rilettura dell'account è in viaggio; se Claude Code non la serve. */
  accountInViaggio: boolean;
  accountNonServito: boolean;
}
interface EsitoAttesa { readonly riuscita: boolean; readonly corpo: Record<string, unknown>; readonly errore: string; readonly scaduta: boolean }

/**
 * I server MCP da ciò che dice Claude Code (riga init o risposta a mcp_status). Si tengono nome, stato, origine, quanti strumenti, versione ed errore;
 * la configurazione no: comandi, argomenti e indirizzi possono portare credenziali. Ciò che la riga non dice (gli strumenti) resta quello di prima.
 */
export function leggiServerMcp(elenco: unknown, prima: readonly ServerMcpChat[]): ServerMcpChat[] {
  if (!Array.isArray(elenco)) return [...prima];
  return elenco.map(oggetto).filter((o) => testo(o['name'], 200)).slice(0, MAX_MCP).map((o) => {
    const nome = testo(o['name'], 200), stato = testo(o['status'], 40) || 'unknown';
    const vecchio = prima.find((s) => s.nome === nome);
    return {
      nome, stato, origine: testo(o['source'], 40) || testo(o['scope'], 40),
      strumenti: Array.isArray(o['tools']) ? o['tools'].length : vecchio && vecchio.stato === stato ? vecchio.strumenti : null,
      versione: testo(oggetto(o['serverInfo'])['version'], 60) || (vecchio && vecchio.stato === stato ? vecchio.versione : ''),
      errore: testo(o['error'], 400).replace(/\s+/g, ' ').trim(),
    };
  });
}

interface DatiProcesso {
  modello: string;
  /** Id del modello → nome che gli dà Claude Code. */
  readonly modelli: Map<string, string>;
  /** I modelli fra cui scegliere. */
  scelte: ModelloChat[];
  effort: string;
  modalita: string;
  contesto: InfoChat['contesto'];
  account: InfoChat['account'];
  versione: string;
  readonly avviataIl: string;
  consumiSessione: ConsumiSessioneChat | null;
}
interface Consumi { limiti: LimiteChat[]; soglie: Soglie; chiesti: number }

export interface AvvioChat {
  readonly programma: string;
  readonly argomenti: readonly string[];
  readonly cartella: string;
  readonly ambiente: Readonly<Record<string, string | undefined>>;
  /** Il registro da cui rileggere lo storico (conversazione ripresa). */
  readonly registro?: string;
  /** Il registro della conversazione, anche se nuova: accanto ci sono quelli di subagent e workflow. */
  readonly conversazione?: string;
}

/**
 * Le chat delle sessioni Claude Code aperte in chat: un processo Claude Code per sessione, che vive quanto la sessione.
 * Gli stati della sessione arrivano dagli hook come nel terminale; qui si aggiungono quelli che gli hook non dicono
 * (la richiesta di permesso, girata ad AI Lab invece che mostrata nella CLI).
 */
export class ChatClaude implements IChat {
  private readonly conversazioni = new Map<string, Conversazione>();
  private readonly ascoltaVoci: ((id: string, v: VoceChat, padre: string) => void)[] = [];
  private readonly ascoltaStati: ((id: string, s: StatoChat) => void)[] = [];
  private readonly inArrivo = new Map<string, { id: string; voce: VoceChat; padre: string }>();
  private readonly lenti = new Map<string, { id: string; voce: VoceChat; padre: string }>();
  private orologioLento: ReturnType<typeof setTimeout> | undefined;
  private readonly lettori = new Map<string, Lettore>();
  private readonly ascoltaInfo: ((id: string, i: InfoChat) => void)[] = [];
  private readonly ascoltaAzzerate: ((id: string) => void)[] = [];
  private readonly ascoltaSessioni: ((id: string, c: CambioSessioneChat) => void)[] = [];
  /** I consumi sono dell'account, non della sessione: una lettura serve tutte le chat dello stesso account. */
  private readonly consumi = new Map<string, Consumi>();
  private orologio: ReturnType<typeof setTimeout> | undefined;

  /** miniatura: come rimpicciolire un'immagine allegata; la dà chi sa leggere le immagini (qui non si sa). */
  constructor(private readonly eventi: (idSessione: string, e: EventoAgente) => void, private readonly lancia: LanciaPilota = lanciaClaude, private readonly adesso: () => number = Date.now, private readonly leggi: LeggiFile = leggiFileDaModificare, private miniatura: Miniatura = () => '') {}

  /** Chi sa leggere le immagini arriva dopo (la finestra): da lì in poi quelle allegate si vedono in piccolo. */
  usaMiniatura(m: Miniatura): void { this.miniatura = m; }
  private readonly inPiccolo: Miniatura = (tipo, dati) => { try { return this.miniatura(tipo, dati); } catch { return ''; } };

  avvia(idSessione: string, a: AvvioChat, suUscita: (codice: number | null, dettaglio: string) => void): void {
    this.chiudi(idSessione);
    const base = (a.conversazione ?? a.registro ?? '').replace(/\.jsonl$/, '');
    const trascrizione = this.nuovaTrascrizione(idSessione);
    // Lo storico prima del processo: le righe nuove si aggiungono dopo.
    if (a.registro) for (const v of storicoDaRegistro(leggiCodaRegistro(a.registro), base, this.inPiccolo)) trascrizione.metti(v);
    const dati: DatiProcesso = { modello: '', modelli: new Map(), scelte: [], effort: '', modalita: '', contesto: null, account: null, versione: '', avviataIl: new Date(this.adesso()).toISOString(), consumiSessione: null };
    const idConversazione = basename(base);
    const c: Conversazione = { trascrizione, idConversazione: ID.test(idConversazione) ? idConversazione : '', comandi: [], soloTerminale: new Set(), sfondo: [], uscite: new Map(), compatta: false, cambi: new Map(), attese: new Map(), mcp: [], cartella: a.cartella, inSospeso: new Map(), turni: 0, fermata: false, richieste: 0, dati, chieste: new Set(), nonServite: new Set(), contestoChiesto: 0, annunciata: '', base, inSfondo: 0, daSolo: false, guardato: '', avanzano: new Set(), segnoSfondo: 0, segnoTurno: 0, accountInViaggio: false, accountNonServito: false };
    this.conversazioni.set(idSessione, c);
    c.processo = this.lanciaRitentando(a, {
      riga: (r) => { if (this.conversazioni.get(idSessione) === c) this.suRiga(idSessione, c, r); },
      fine: (dettaglio, codice) => {
        // Nessuno risponderà più: chi aspetta (una domanda a margine, un server MCP) lo sa ora, non alla scadenza.
        for (const rispondi of [...c.attese.values()]) rispondi({ riuscita: false, corpo: {}, errore: '', scaduta: false });
        c.attese.clear();
        if (this.conversazioni.get(idSessione) !== c) return;
        this.svuota();
        this.svuotaLenti();
        if (c.attesaFine) clearTimeout(c.attesaFine);
        if (c.attesaCoda) clearTimeout(c.attesaCoda);
        this.conversazioni.delete(idSessione);
        suUscita(codice ?? null, dettaglio);
      },
    });
    this.scrivi(c, { type: 'control_request', request_id: ID_PRESENTAZIONE, request: { subtype: 'initialize' } });
  }

  /**
   * Avvia Claude Code e, se rifiuta di riprendere perché non è riuscito a controllare il worktree della conversazione, lo riavvia
   * dopo poco: è lui a dirlo passeggero (git lento, tipico quando AI Lab riapre molte sessioni insieme). Per chi ascolta è un
   * processo solo; ciò che gli si era scritto prima del rifiuto si riscrive al successivo.
   */
  private lanciaRitentando(a: AvvioChat, ascolto: Parameters<LanciaPilota>[3]): ProcessoPilota {
    let vivo: ProcessoPilota | undefined, attesa: ReturnType<typeof setTimeout> | undefined;
    let scritte: string[] | undefined = [];
    let tentativi = 0, chiusa = false;
    const parti = (): void => {
      let ritenta = false;
      vivo = this.lancia({ programma: a.programma, fileMcp: '', ambiente: a.ambiente }, a.argomenti, a.cartella, {
        riga: (r) => {
          if (scritte && r.includes('"worktree_unverified"') && tentativi < ATTESE_RITENTATIVO_MS.length) {
            try { ritenta = (JSON.parse(r) as Record<string, unknown>)['startup_failure_reason'] === 'worktree_unverified'; } catch { /* non è una riga intera */ }
            if (ritenta) return;
          }
          // Ha risposto: è partito davvero, e non c'è più nulla da riscrivere.
          if (scritte && r.includes('"control_response"')) scritte = undefined;
          ascolto.riga(r);
        },
        fine: (dettaglio, codice) => {
          vivo = undefined;
          if (!ritenta || chiusa) { ascolto.fine(dettaglio, codice); return; }
          attesa = setTimeout(() => { attesa = undefined; parti(); for (const r of scritte ?? []) vivo?.scrivi(r); }, ATTESE_RITENTATIVO_MS[tentativi++]);
        },
      });
    };
    parti();
    return {
      scrivi: (r) => { scritte?.push(r); vivo?.scrivi(r); },
      chiudi: () => {
        chiusa = true;
        if (attesa) { clearTimeout(attesa); attesa = undefined; ascolto.fine('', null); return; }
        vivo?.chiudi();
      },
    };
  }

  eVivo(idSessione: string): boolean { return this.conversazioni.has(idSessione); }

  /** Chiude il processo (la sessione si ferma). */
  chiudi(idSessione: string): void { this.conversazioni.get(idSessione)?.processo?.chiudi(); }
  chiudiTutti(): void { for (const id of [...this.conversazioni.keys()]) this.chiudi(id); }

  private nuovaTrascrizione(idSessione: string): TrascrizioneChat {
    return new TrascrizioneChat((v, padre) => this.consegna(idSessione, v, padre), '', undefined, this.inPiccolo);
  }

  invia(idSessione: string, testo: string, immagini: readonly ImmagineChat[] = []): boolean {
    const c = this.conversazioni.get(idSessione);
    const allegate = immagini.filter((i) => TIPI_IMMAGINE.includes(i.tipo) && i.dati.length > 0 && i.dati.length <= MAX_BASE64_IMMAGINE).slice(0, MAX_IMMAGINI_MESSAGGIO);
    if (!c || (!testo.trim() && allegate.length === 0)) return false;
    c.trascrizione.utente(testo, allegate.map((i) => this.inPiccolo(i.tipo, i.dati)));
    c.turni++;
    c.fermata = false;
    // Senza immagini il messaggio è il suo testo, com'è sempre stato; con le immagini, il testo e poi loro.
    const contenuto = allegate.length === 0 ? testo : [...(testo.trim() ? [{ type: 'text', text: testo }] : []), ...allegate.map((i) => ({ type: 'image', source: { type: 'base64', media_type: i.tipo, data: i.dati } }))];
    this.scrivi(c, { type: 'user', message: { role: 'user', content: contenuto } });
    this.stato(idSessione, c);
    this.eventi(idSessione, { tipo: 'prompt' });
    // Una sessione creata senza nome lo prende dal primo messaggio: lo decide chi ascolta.
    if (testo.trim()) for (const a of this.ascoltaSessioni) a(idSessione, { messaggio: testo.slice(0, 2000) });
    return true;
  }

  rispondi(idSessione: string, idVoce: string, r: RispostaChat): void {
    const c = this.conversazioni.get(idSessione);
    const s = c?.inSospeso.get(idVoce);
    const v = c?.trascrizione.trova(idVoce);
    if (!c || !s || !v) return;
    c.inSospeso.delete(idVoce);
    let risposta: Record<string, unknown>;
    if (r.tipo === 'nega') risposta = { behavior: 'deny', message: r.messaggio?.trim() ? rifiutoConMotivo(r.messaggio.trim()) : RIFIUTO_SENZA_MOTIVO };
    else if (r.tipo === 'rispondi') risposta = { behavior: 'allow', updatedInput: { ...s.input, answers: r.risposte } };
    else risposta = { behavior: 'allow', updatedInput: s.input, ...(r.sempre && Array.isArray(s.suggerimenti) && s.suggerimenti.length ? { updatedPermissions: s.suggerimenti } : {}) };
    this.scrivi(c, { type: 'control_response', response: { subtype: 'success', request_id: idVoce, response: risposta } });
    if (v.tipo === 'permesso') c.trascrizione.metti({ ...v, stato: r.tipo === 'nega' ? 'negato' : r.tipo === 'consenti' && r.sempre ? 'consentito-sempre' : 'consentito' });
    else if (v.tipo === 'domanda') c.trascrizione.metti({ ...v, stato: 'risposta', risposte: r.tipo === 'rispondi' ? r.risposte : {} });
    else if (v.tipo === 'piano') c.trascrizione.metti({ ...v, stato: r.tipo === 'nega' ? 'respinto' : 'approvato' });
    // Risposto: l'agente riprende a lavorare (ti-aspetta → al-lavoro).
    this.eventi(idSessione, { tipo: 'strumento' });
  }

  ferma(idSessione: string): void {
    const c = this.conversazioni.get(idSessione);
    // Si ferma il turno in corso e, con lui, i lavori in background: Claude Code li arresta anche a turno concluso.
    if (!c || (this.libero(c) && c.inSfondo === 0)) return;
    c.fermata = true;
    this.scrivi(c, { type: 'control_request', request_id: 'ailab-stop-' + ++c.richieste, request: { subtype: 'interrupt' } });
    this.annullaSospesi(c);
  }

  /**
   * Modalità, modello ed effort si cambiano con una richiesta a Claude Code: vale da subito, anche a turno in corso, e resta finché il processo vive.
   * La barra mostra subito ciò che si è scelto (Claude Code risponde alle richieste una per volta, e appena aperto ne ha altre in fila):
   * se poi rifiuta, torna ciò che c'era e si dice perché.
   */
  imposta(idSessione: string, cambio: CambioChat): void {
    const c = this.conversazioni.get(idSessione);
    if (!c) return;
    const d = c.dati;
    let richiesta: Record<string, unknown> | undefined;
    let prima = '';
    if (cambio.tipo === 'modalita') {
      if (!MODALITA_CHAT.includes(cambio.valore) || cambio.valore === d.modalita) return;
      richiesta = { subtype: 'set_permission_mode', mode: cambio.valore };
      prima = d.modalita;
      d.modalita = cambio.valore;
    } else if (cambio.tipo === 'modello') {
      const scelto = d.scelte.find((m) => m.valore === cambio.valore);
      if (!scelto) return;
      richiesta = { subtype: 'set_model', model: cambio.valore };
      prima = d.modello;
      d.modello = scelto.id || d.modello;
    } else {
      if (cambio.valore !== '' && !this.livelliEffort(c).includes(cambio.valore)) return;
      // L'effort è un'impostazione: quella data così vale per la sessione e non tocca i file dell'utente; null torna al predefinito.
      richiesta = { subtype: 'apply_flag_settings', settings: { effortLevel: cambio.valore || null } };
      prima = d.effort;
      d.effort = cambio.valore || d.effort;
    }
    const id = PREFISSO_CAMBIO + ++c.richieste;
    c.cambi.set(id, { cambio, prima });
    this.scrivi(c, { type: 'control_request', request_id: id, request: richiesta });
    this.annuncia(idSessione, c);
  }

  /** I livelli di effort del modello in uso; se non lo si riconosce, quelli del primo modello che ne ha. */
  private livelliEffort(c: Conversazione): readonly string[] {
    const scelte = c.dati.scelte;
    return (scelte.find((m) => m.id === c.dati.modello && m.valore !== 'default') ?? scelte.find((m) => m.id === c.dati.modello) ?? scelte.find((m) => m.effort.length > 0))?.effort ?? [];
  }

  comandi(idSessione: string): ComandoChat[] {
    const c = this.conversazioni.get(idSessione);
    return c ? c.comandi.filter((x) => !c.soloTerminale.has(x.nome)) : [];
  }

  fermaComando(idSessione: string, idComando: string): void {
    const c = this.conversazioni.get(idSessione);
    if (!c || !c.sfondo.some((x) => x.id === idComando)) return;
    this.scrivi(c, { type: 'control_request', request_id: 'ailab-stop-' + ++c.richieste, request: { subtype: 'stop_task', task_id: idComando } });
  }

  uscitaComando(idSessione: string, idComando: string): string | null {
    const percorso = this.conversazioni.get(idSessione)?.uscite.get(idComando);
    return percorso ? leggiCoda(percorso, CODA_USCITA) : null;
  }

  mcp(idSessione: string): Promise<readonly ServerMcpChat[] | null> {
    const c = this.conversazioni.get(idSessione);
    if (!c) return Promise.resolve(null);
    return this.attendi(c, { subtype: 'mcp_status' }, TEMPO_MCP_MS).then((e) => {
      if (e.riuscita && this.conversazioni.get(idSessione) === c) { c.mcp = leggiServerMcp(e.corpo['mcpServers'], c.mcp); this.annuncia(idSessione, c); }
      return c.mcp;
    });
  }

  async agisciMcp(idSessione: string, nome: string, azione: AzioneMcpChat): Promise<EsitoMcpChat> {
    const c = this.conversazioni.get(idSessione);
    if (!c || !c.mcp.some((s) => s.nome === nome)) return { esito: 'errore', motivo: '' };
    const richiesta = azione === 'riconnetti' ? { subtype: 'mcp_reconnect', serverName: nome } : { subtype: 'mcp_toggle', serverName: nome, enabled: azione === 'attiva' };
    const e = await this.attendi(c, richiesta, TEMPO_AZIONE_MCP_MS);
    // Com'è andata davvero lo dice lo stato del server: lo si rilegge comunque.
    void this.mcp(idSessione);
    return e.riuscita ? { esito: 'fatto', motivo: '' } : { esito: e.scaduta ? 'tempo' : 'errore', motivo: e.errore };
  }

  async aMargine(idSessione: string, domanda: string, storia: readonly DomandaMargineChat[]): Promise<EsitoMargineChat> {
    const c = this.conversazioni.get(idSessione);
    if (!c || !domanda.trim()) return { esito: 'errore', risposta: '', sintetica: false, motivo: '' };
    const e = await this.attendi(c, { subtype: 'side_question', question: domanda, history: storia.map((x) => ({ question: x.domanda, response: x.risposta })) }, TEMPO_MARGINE_MS);
    if (e.scaduta) return { esito: 'tempo', risposta: '', sintetica: false, motivo: '' };
    if (!e.riuscita) return { esito: /side_question_busy|busy/i.test(e.errore) ? 'occupato' : 'errore', risposta: '', sintetica: false, motivo: e.errore };
    return { esito: 'fatto', risposta: testo(e.corpo['response'], 100_000), sintetica: e.corpo['synthetic'] === true, motivo: '' };
  }

  /** Una richiesta a Claude Code di cui serve la risposta; se non arriva in tempo, si risolve come scaduta. */
  private attendi(c: Conversazione, richiesta: Record<string, unknown>, ms: number): Promise<EsitoAttesa> {
    return new Promise((ok) => {
      const id = PREFISSO_ATTESA + ++c.richieste;
      const limite = setTimeout(() => { if (c.attese.delete(id)) ok({ riuscita: false, corpo: {}, errore: '', scaduta: true }); }, ms);
      c.attese.set(id, (e) => { clearTimeout(limite); ok(e); });
      this.scrivi(c, { type: 'control_request', request_id: id, request: richiesta });
    });
  }

  private comandiInSfondo(c: Conversazione): ComandoSfondoChat[] {
    return c.sfondo.map((x) => {
      const v = c.trascrizione.strumentoDiLavoro(x.id);
      return { ...x, comando: v?.dettaglio.tipo === 'comando' ? v.dettaglio.comando : '' };
    });
  }

  storico(idSessione: string, origine?: OrigineChat): { voci: VoceChat[]; occupato: boolean; inSfondo: number; comandi: ComandoSfondoChat[]; compatta: boolean; info: InfoChat | null } {
    const c = this.conversazioni.get(idSessione);
    if (c) { this.svuota(); this.svuotaLenti(); return { voci: c.trascrizione.elenco(), occupato: !this.libero(c), inSfondo: c.inSfondo, comandi: this.comandiInSfondo(c), compatta: c.compatta, info: this.infoDi(c) }; }
    const registro = origine ? percorsoRegistro(origine.cartella, origine.idConversazione) : '';
    return { voci: registro ? storicoDaRegistro(leggiCodaRegistro(registro), registro.replace(/\.jsonl$/, ''), this.inPiccolo) : [], occupato: false, inSfondo: 0, comandi: [], compatta: false, info: null };
  }

  agente(idSessione: string, rif: RifAgenteChat, origine?: OrigineChat): VoceChat[] {
    const c = this.conversazioni.get(idSessione);
    if (c) {
      // Da qui in poi i passi nuovi di questo subagent vanno all'interfaccia man mano. Gli agenti di un workflow non passano dal flusso: si rileggono.
      c.guardato = rif.idCorsa ? '' : rif.idStrumento;
      const viva = rif.idCorsa ? undefined : c.trascrizione.figlio(rif.idStrumento);
      if (viva) {
        this.svuota();
        // Dal flusso non passa il compito che il subagent ha ricevuto: lo dice lo strumento che l'ha lanciato, e va per primo come nel suo registro.
        const compito = c.trascrizione.strumento(rif.idStrumento)?.attivita?.compito ?? '';
        return compito ? [{ tipo: 'utente', id: 'u-compito', testo: compito }, ...viva.elenco()] : viva.elenco();
      }
    }
    const base = c?.base || (origine ? percorsoRegistro(origine.cartella, origine.idConversazione).replace(/\.jsonl$/, '') : '');
    // Gli identificativi arrivano dall'interfaccia: il percorso si compone qui, e solo con quelli nella forma di Claude Code.
    if (!base || !ID.test(rif.idAgente) || (rif.idCorsa !== '' && !ID.test(rif.idCorsa))) return [];
    return this.leggiAgente(rif.idCorsa ? join(base, 'subagents', 'workflows', rif.idCorsa, 'agent-' + rif.idAgente + '.jsonl') : join(base, 'subagents', 'agent-' + rif.idAgente + '.jsonl'));
  }

  workflow(idSessione: string, idCorsa: string, origine?: OrigineChat): DettaglioWorkflowChat | null {
    const c = this.conversazioni.get(idSessione);
    const base = c?.base || (origine ? percorsoRegistro(origine.cartella, origine.idConversazione).replace(/\.jsonl$/, '') : '');
    // L'id arriva dall'interfaccia: il percorso si compone qui, e solo con un id nella forma di Claude Code.
    if (!base || !ID.test(idCorsa)) return null;
    try {
      const f = join(base, 'workflows', idCorsa + '.json');
      if (statSync(f).size > MAX_STATO_WORKFLOW) return null;
      return dettaglioDaStatoWorkflow(JSON.parse(readFileSync(f, 'utf8')));
    } catch { return null; }
  }

  private leggiAgente(percorso: string): VoceChat[] {
    let fd: number | undefined;
    try {
      const size = statSync(percorso).size;
      let l = this.lettori.get(percorso);
      if (!l || size < l.letti) {
        // Un registro smisurato si legge dalla fine: i primi passi restano nel file.
        const da = Math.max(0, size - MAX_REGISTRO_AGENTE);
        l = { letti: da, resto: '', aMeta: da > 0, decodifica: new StringDecoder('utf8'), trascrizione: new TrascrizioneChat(undefined, 'agente') };
      }
      this.lettori.delete(percorso);
      this.lettori.set(percorso, l);
      if (this.lettori.size > MAX_LETTORI) this.lettori.delete(this.lettori.keys().next().value as string);
      if (size > l.letti) {
        fd = openSync(percorso, 'r');
        const buf = Buffer.alloc(Math.min(BLOCCO_LETTURA, size - l.letti));
        while (l.letti < size) {
          const n = readSync(fd, buf, 0, Math.min(buf.length, size - l.letti), l.letti);
          if (n <= 0) break;
          l.letti += n;
          let t = l.resto + l.decodifica.write(buf.subarray(0, n));
          if (l.aMeta) {
            // Si è partiti a metà di una riga: vale dalla prossima.
            const i = t.indexOf('\n');
            if (i < 0) { l.resto = ''; continue; }
            t = t.slice(i + 1);
            l.aMeta = false;
          }
          const righe = t.split('\n');
          l.resto = righe.pop() ?? '';
          // Una riga smisurata non è un messaggio: non la si tiene in attesa della sua fine.
          if (l.resto.length > MAX_RIGA_AGENTE) { l.resto = ''; l.aMeta = true; }
          for (const r of righe) { const m = messaggioDiRegistro(r); if (m) l.trascrizione.riga(m, true); }
        }
      }
      return l.trascrizione.elenco();
    } catch {
      return [];
    } finally {
      if (fd !== undefined) closeSync(fd);
    }
  }

  suVoce(a: (idSessione: string, voce: VoceChat, padre: string) => void): void { this.ascoltaVoci.push(a); }
  suStato(a: (idSessione: string, stato: StatoChat) => void): void { this.ascoltaStati.push(a); }
  suInfo(a: (idSessione: string, info: InfoChat) => void): void { this.ascoltaInfo.push(a); }
  suAzzerata(a: (idSessione: string) => void): void { this.ascoltaAzzerate.push(a); }
  suSessione(a: (idSessione: string, cambio: CambioSessioneChat) => void): void { this.ascoltaSessioni.push(a); }

  private infoDi(c: Conversazione): InfoChat {
    const d = c.dati;
    return {
      modello: d.modello, nomeModello: d.modelli.get(d.modello) ?? nomeModello(d.modello || null) ?? '', effort: d.effort, modalita: d.modalita,
      contesto: d.contesto, account: d.account, limiti: this.consumi.get(d.account?.email ?? '')?.limiti ?? [], modelli: d.scelte, avviataIl: d.avviataIl, versione: d.versione, mcp: c.mcp, consumiSessione: d.consumiSessione,
    };
  }

  private annuncia(idSessione: string, c: Conversazione): void {
    const info = this.infoDi(c);
    const impronta = JSON.stringify(info);
    if (impronta === c.annunciata) return;
    c.annunciata = impronta;
    for (const a of this.ascoltaInfo) a(idSessione, info);
  }

  /** I comandi con la barra come li elenca Claude Code: se ne tengono nome, descrizione breve, forma degli argomenti e alias. */
  private leggiComandi(c: Conversazione, elenco: unknown): void {
    if (!Array.isArray(elenco)) return;
    const nome = /^[^\s/]{1,100}$/;
    c.comandi = elenco.map(oggetto).filter((o) => nome.test(testo(o['name']))).slice(0, MAX_COMANDI).map((o) => ({
      nome: testo(o['name']),
      descrizione: testo(o['description'], 2000).replace(/\s+/g, ' ').trim().slice(0, 200),
      argomenti: testo(o['argumentHint'], 200).replace(/\s+/g, ' ').trim(),
      alias: (Array.isArray(o['aliases']) ? o['aliases'] : []).map((a) => testo(a)).filter((a) => nome.test(a)).slice(0, 8),
    }));
  }

  /** La conversazione di Claude Code è un'altra: i registri degli agenti stanno sotto il suo id, e la sessione deve riprendere da lì. */
  private cambiaConversazione(idSessione: string, c: Conversazione, id: string): void {
    if (!ID.test(id) || id === c.idConversazione) return;
    c.idConversazione = id;
    if (c.base) c.base = join(dirname(c.base), id);
    // Conversazione nuova (/clear): Claude Code ricomincia a contare da zero (provato con 2.1.353 il 2026-12-21).
    if (c.dati.consumiSessione) { c.dati.consumiSessione = null; this.annuncia(idSessione, c); }
    for (const a of this.ascoltaSessioni) a(idSessione, { idConversazione: id });
  }

  private chiedi(c: Conversazione, cosa: Lettura): void {
    if (c.chieste.has(cosa) || c.nonServite.has(cosa)) return;
    c.chieste.add(cosa);
    if (cosa === 'contesto') c.contestoChiesto = this.adesso();
    this.scrivi(c, { type: 'control_request', request_id: PREFISSO_LETTURA + cosa + '-' + ++c.richieste, request: { subtype: SOTTOTIPO[cosa] } });
  }

  /** Chiede di nuovo l'account. Vero se una rilettura è in viaggio: i consumi si leggono alla sua risposta. */
  private rileggiAccount(c: Conversazione): boolean {
    if (c.accountInViaggio) return true;
    if (c.accountNonServito || !c.dati.account) return false;
    c.accountInViaggio = true;
    this.scrivi(c, { type: 'control_request', request_id: PREFISSO_ACCOUNT + ++c.richieste, request: { subtype: 'initialize' } });
    return true;
  }

  private consumiDi(c: Conversazione): Consumi {
    const chiave = c.dati.account?.email ?? '';
    let x = this.consumi.get(chiave);
    if (!x) { x = { limiti: [], soglie: SOGLIE, chiesti: 0 }; this.consumi.set(chiave, x); }
    return x;
  }

  private chiediConsumi(c: Conversazione): void {
    const x = this.consumiDi(c);
    if (x.chiesti && this.adesso() - x.chiesti < INTERVALLO_CONSUMI_MS) return;
    if (c.chieste.has('consumi') || c.nonServite.has('consumi')) return;
    x.chiesti = this.adesso();
    this.chiedi(c, 'consumi');
  }

  /** I consumi nuovi vanno a tutte le chat dello stesso account. */
  private annunciaConsumi(x: Consumi): void {
    for (const [id, c] of this.conversazioni) if (this.consumi.get(c.dati.account?.email ?? '') === x) this.annuncia(id, c);
  }

  /** Le risposte alle richieste di AI Lab: la presentazione e le letture per la barra. Delle altre (l'interruzione) non serve nulla. */
  private risposta(idSessione: string, c: Conversazione, m: Record<string, unknown>): void {
    const r = oggetto(m['response']);
    const id = testo(r['request_id']);
    const riuscita = r['subtype'] === 'success';
    const corpo = oggetto(r['response']);
    const d = c.dati;
    const attesa = c.attese.get(id);
    if (attesa) { c.attese.delete(id); attesa({ riuscita, corpo, errore: testo(r['error'], 400), scaduta: false }); return; }
    if (id === ID_PRESENTAZIONE) {
      if (!riuscita) c.accountNonServito = true;
      if (riuscita) {
        const a = oggetto(corpo['account']);
        const email = testo(a['email']);
        d.account = email ? { email, organizzazione: testo(a['organization']), piano: testo(a['subscriptionType'], 60) } : null;
        // Una sessione nuova su un altro account: l'account può essere cambiato per tutte, le altre si rileggono.
        if (email) for (const o of this.conversazioni.values()) if (o !== c && o.dati.account && o.dati.account.email !== email) this.rileggiAccount(o);
        const scelte: ModelloChat[] = [];
        for (const x of Array.isArray(corpo['models']) ? corpo['models'] : []) {
          const o = oggetto(x);
          const modello = testo(o['resolvedModel']), nome = testo(o['displayName'], 60), valore = testo(o['value'], 80);
          if (modello && nome && o['value'] !== 'default' && !d.modelli.has(modello)) d.modelli.set(modello, nome);
          if (valore && nome && scelte.length < MAX_MODELLI && !scelte.some((s) => s.valore === valore)) scelte.push({
            valore, id: modello, nome,
            effort: o['supportsEffort'] === true && Array.isArray(o['supportedEffortLevels']) ? o['supportedEffortLevels'].map((l) => testo(l, 20)).filter(Boolean).slice(0, 10) : [],
            auto: o['supportsAutoMode'] === true, passato: o['overflow'] === true,
          });
        }
        d.scelte = scelte;
        d.modalita = testo(corpo['current_permission_mode'], 40) || d.modalita;
        d.versione = testo(corpo['claude_code_version'], 40) || d.versione;
        this.leggiComandi(c, corpo['commands']);
      }
      this.chiedi(c, 'impostazioni');
      this.chiedi(c, 'contesto');
      this.chiediConsumi(c);
    } else if (id.startsWith(PREFISSO_ACCOUNT)) {
      c.accountInViaggio = false;
      if (!riuscita) c.accountNonServito = true;
      const prima = d.account;
      const a = oggetto(corpo['account']);
      const email = riuscita ? testo(a['email']) : '';
      if (prima && email && email !== prima.email) {
        d.account = { email, organizzazione: testo(a['organization']), piano: testo(a['subscriptionType'], 60) };
        // I consumi di prima hanno dentro quelli del nuovo account (le chiamate del turno in cui è cambiato):
        // si rileggono. Il cambio vale per tutte le sessioni aperte: anche le altre sull'account di prima si rileggono subito.
        this.consumi.delete(prima.email);
        for (const [altro, o] of this.conversazioni) if (o !== c && o.dati.account?.email === prima.email && !this.rileggiAccount(o)) this.annuncia(altro, o);
      }
      this.chiediConsumi(c);
    } else if (id.startsWith(PREFISSO_CAMBIO)) {
      const chiesto = c.cambi.get(id);
      c.cambi.delete(id);
      if (!chiesto) return;
      const cambio = chiesto.cambio;
      if (!riuscita) {
        // Rifiutato: torna ciò che c'era (se nel frattempo non si è chiesto altro), e si rilegge ciò che vale davvero.
        if (c.cambi.size === 0) { if (cambio.tipo === 'modalita') d.modalita = chiesto.prima; else if (cambio.tipo === 'modello') d.modello = chiesto.prima; else d.effort = chiesto.prima; }
        c.trascrizione.avviso('non-cambiato', testo(r['error'], 500));
        c.chieste.delete('impostazioni');
        this.chiedi(c, 'impostazioni');
        this.annuncia(idSessione, c);
        return;
      }
      if (cambio.tipo === 'modalita') d.modalita = testo(corpo['mode'], 40) || cambio.valore;
      else if (cambio.tipo === 'modello') {
        d.modello = testo(corpo['model']) || d.modello;
        // Il modello scelto qui è quello della sessione: AI Lab lo ricorda per il prossimo avvio.
        for (const a of this.ascoltaSessioni) a(idSessione, { modello: cambio.valore === 'default' ? '' : cambio.valore });
      }
      // Ciò che ne consegue (l'effort applicato, la finestra del modello nuovo) si rilegge, anche se una lettura era già in viaggio.
      for (const cosa of ['impostazioni', 'contesto'] as const) { c.chieste.delete(cosa); this.chiedi(c, cosa); }
    } else if (id.startsWith(PREFISSO_LETTURA)) {
      const cosa = id.slice(PREFISSO_LETTURA.length).split('-')[0] as Lettura;
      c.chieste.delete(cosa);
      if (!riuscita) { c.nonServite.add(cosa); return; }
      if (cosa === 'impostazioni') {
        // Della risposta si leggono solo modello ed effort applicati: il resto sono le impostazioni dell'utente, ambiente compreso.
        const applicate = oggetto(corpo['applied']);
        // Con un cambio ancora in viaggio questa lettura dice ciò che valeva prima: la si rifà quando il cambio è confermato.
        if (c.cambi.size === 0) {
          d.modello = testo(applicate['model']) || d.modello;
          d.effort = testo(applicate['effort'], 20);
        }
      } else if (cosa === 'contesto') {
        const percentuale = numero(corpo['percentage']);
        d.contesto = percentuale === undefined ? null : { percento: Math.max(0, Math.min(100, Math.round(percentuale))), token: numero(corpo['totalTokens']) ?? 0, finestra: numero(corpo['maxTokens']) ?? 0 };
        d.modello = testo(corpo['model']) || d.modello;
      } else if (cosa === 'consumi') {
        const x = this.consumiDi(c);
        const letti = limitiDaConsumi(corpo);
        x.limiti = letti.limiti;
        x.soglie = letti.soglie;
        this.annunciaConsumi(x);
        return;
      } else return;
    } else return;
    this.annuncia(idSessione, c);
  }

  /** Ciò che i messaggi dicono di passaggio: il modello, la modalità dei permessi, i consumi dopo ogni chiamata. */
  private osserva(idSessione: string, c: Conversazione, m: Record<string, unknown>): void {
    const d = c.dati;
    if (m['type'] === 'system') {
      if (m['subtype'] === 'init') {
        d.modello = testo(m['model']) || d.modello;
        d.versione = testo(m['claude_code_version'], 40) || d.versione;
      }
      d.modalita = testo(m['permissionMode'], 40) || d.modalita;
    } else if (m['type'] === 'assistant' && !m['parent_tool_use_id']) {
      const modello = testo(oggetto(m['message'])['model']);
      if (modello && !modello.startsWith('<')) d.modello = modello;
      if (this.adesso() - c.contestoChiesto >= INTERVALLO_CONTESTO_MS) this.chiedi(c, 'contesto');
    } else if (m['type'] === 'rate_limit_event') {
      const x = this.consumiDi(c);
      const vivi = limitiDaEvento(oggetto(m['rate_limit_info']), x.soglie);
      if (vivi.length === 0) return;
      x.limiti = [...x.limiti.filter((l) => !vivi.some((v) => v.tipo === l.tipo)), ...vivi].sort((a, b) => ORDINE[a.tipo] - ORDINE[b.tipo]);
      this.annunciaConsumi(x);
      return;
    } else if (m['type'] === 'result') {
      d.consumiSessione = consumiDaRisultato(m) ?? d.consumiSessione;
      this.chiedi(c, 'impostazioni');
      this.chiedi(c, 'contesto');
      if (!this.rileggiAccount(c)) this.chiediConsumi(c);
    } else return;
    this.annuncia(idSessione, c);
  }

  private suRiga(idSessione: string, c: Conversazione, riga: string): void {
    let m: Record<string, unknown>;
    try { m = JSON.parse(riga) as Record<string, unknown>; } catch { return; }
    if (m['type'] === 'control_request') { this.richiesta(idSessione, c, m); return; }
    if (m['type'] === 'control_response') { this.risposta(idSessione, c, m); return; }
    // /clear: la conversazione ricomincia da capo. Le voci di prima restano nel registro di prima.
    // L'id nuovo (quello del registro, da cui riprendere) non è in questa riga: «new_conversation_id» è l'id dell'evento,
    // e «session_id» è ancora quello di prima. Lo dice la riga init che segue.
    if (m['type'] === 'conversation_reset') {
      this.svuota();
      this.svuotaLenti();
      c.inSospeso.clear();
      c.avanzano.clear();
      c.guardato = '';
      c.trascrizione = this.nuovaTrascrizione(idSessione);
      for (const a of this.ascoltaAzzerate) a(idSessione);
      return;
    }
    if (m['type'] === 'control_cancel_request') {
      const id = String(m['request_id'] ?? '');
      const v = c.trascrizione.trova(id);
      c.inSospeso.delete(id);
      if (v && 'stato' in v && v.stato === 'in-attesa') c.trascrizione.metti({ ...v, stato: 'annullato' } as VoceChat);
      return;
    }
    // Non è un turno finito male: Claude Code sta per uscire, e la sessione lo saprà dall'uscita.
    if (avvioRifiutato(m)) { if (!c.fermata) c.trascrizione.avviso('non-partito', motivoErrore(m)); return; }
    c.trascrizione.riga(m);
    if (m['type'] === 'assistant' || (m['type'] === 'system' && (m['subtype'] === 'init' || m['status'] === 'requesting'))) c.segnoTurno++;
    if (m['type'] === 'user') this.uscitaDiSfondo(c, oggetto(m['tool_use_result']));
    if (m['type'] === 'system') this.lavori(idSessione, c, m);
    // Di norma lo annuncia lo stato («requesting»); se manca, lo dice il primo messaggio di Claude fuori da ogni turno.
    else if (m['type'] === 'assistant' && !testo(m['parent_tool_use_id']) && this.libero(c)) this.parteDaSolo(idSessione, c);
    if (m['type'] === 'result') {
      const riuscito = m['subtype'] === 'success' && m['is_error'] !== true;
      if (!riuscito && !c.fermata) c.trascrizione.avviso('errore', motivoErrore(m));
      c.trascrizione.fineTurno(numero(m['duration_ms']) ?? 0);
      // Un turno partito da solo (la fine di un lavoro in background) non risponde a un messaggio mandato da qui.
      if (oggetto(m['origin'])['kind'] === 'task-notification' || (c.turni === 0 && c.daSolo)) c.daSolo = false;
      else c.turni = Math.max(0, c.turni - 1);
      this.chiudiTurno(idSessione, c);
      if (c.turni > 0) this.aspettaCoda(idSessione, c);
    }
    this.osserva(idSessione, c, m);
  }

  private libero(c: Conversazione): boolean { return c.turni === 0 && !c.daSolo; }

  private chiudiTurno(idSessione: string, c: Conversazione): void {
    const libero = this.libero(c);
    // Finché un lavoro in background continua, ciò che i suoi agenti hanno chiesto aspetta ancora una risposta, e la sessione non ha finito.
    if (libero) { c.fermata = false; if (c.inSfondo === 0) this.annullaSospesi(c); }
    this.stato(idSessione, c);
    if (libero && c.inSfondo === 0) this.eventi(idSessione, { tipo: 'fine-turno' });
  }

  /**
   * Un messaggio mandato mentre Claude usa uno strumento entra nel turno in corso, che si chiude con un solo «result»: se dopo
   * il «result» non parte un altro turno, i messaggi rimasti in conto erano stati assorbiti (Claude Code 2.1.353).
   * Contano solo quelli in conto adesso: uno mandato durante l'attesa aspetta il suo turno.
   */
  private aspettaCoda(idSessione: string, c: Conversazione): void {
    if (c.attesaCoda) clearTimeout(c.attesaCoda);
    const segno = c.segnoTurno, inConto = c.turni;
    c.attesaCoda = setTimeout(() => {
      c.attesaCoda = undefined;
      if (this.conversazioni.get(idSessione) !== c || c.segnoTurno !== segno) return;
      c.turni = Math.max(0, c.turni - inConto);
      this.chiudiTurno(idSessione, c);
    }, ATTESA_CODA_MS);
    c.attesaCoda.unref?.();
  }

  /** Dove finisce l'uscita di un comando in background: lo dice Claude Code, e solo un file con quel nome si prende per buono. */
  private uscitaDiSfondo(c: Conversazione, dato: Record<string, unknown>, id = testo(dato['backgroundTaskId'], 80), percorso = testo(dato['backgroundOutputPath'], 1000)): void {
    if (!ID.test(id) || !isAbsolute(percorso) || basename(percorso) !== id + '.output') return;
    c.uscite.set(id, percorso);
    if (c.uscite.size > 200) c.uscite.delete(c.uscite.keys().next().value as string);
  }

  /** A turno concluso i lavori in background continuano: la sessione risulta al lavoro (un segnale ogni tanto, non a ogni passo). */
  private segnaLavoro(idSessione: string, c: Conversazione): void {
    if (c.segnoSfondo && this.adesso() - c.segnoSfondo < INTERVALLO_SEGNO_MS) return;
    c.segnoSfondo = this.adesso();
    this.eventi(idSessione, { tipo: 'strumento' });
  }

  /** Ciò che Claude Code fa fuori dal turno: i lavori in background, e i turni che partono da soli quando uno finisce. */
  private lavori(idSessione: string, c: Conversazione, m: Record<string, unknown>): void {
    const sotto = typeof m['subtype'] === 'string' ? m['subtype'] : '';
    if (sotto === 'init') {
      // La conversazione può avere un id diverso da quello chiesto (e dopo /clear è un'altra).
      this.cambiaConversazione(idSessione, c, testo(m['session_id']));
      if (Array.isArray(m['terminal_slash_commands'])) c.soloTerminale = new Set(m['terminal_slash_commands'].map((x) => testo(x)).filter(Boolean));
      if (Array.isArray(m['mcp_servers'])) { c.mcp = leggiServerMcp(m['mcp_servers'], c.mcp); this.annuncia(idSessione, c); }
    } else if (sotto === 'commands_changed') this.leggiComandi(c, m['commands']);
    else if (sotto === 'task_notification') this.uscitaDiSfondo(c, {}, testo(m['task_id'], 80), testo(m['output_file'], 1000));
    else if (sotto === 'status' && (m['status'] === 'compacting') !== c.compatta) {
      c.compatta = m['status'] === 'compacting';
      this.stato(idSessione, c);
    } else if (sotto === 'background_tasks_changed') {
      const lavori = (Array.isArray(m['tasks']) ? m['tasks'] : []).map(oggetto);
      // I comandi di shell in background si elencano a parte: si vedono e si fermano uno per uno.
      const sfondo = lavori.filter((x) => x['task_type'] === 'local_bash' && ID.test(testo(x['task_id']))).slice(0, 50).map((x) => {
        const inizio = numero(x['start_time']);
        return { id: testo(x['task_id']), descrizione: testo(x['description'], 300).replace(/\s+/g, ' ').trim(), avviatoIl: inizio && inizio > 0 && inizio < 8.64e15 ? new Date(inizio).toISOString() : '' };
      });
      const cambiati = JSON.stringify(sfondo) !== JSON.stringify(c.sfondo);
      c.sfondo = sfondo;
      // Contano subagent e workflow. Un comando lasciato in background (un server, per dire) può non finire mai, e Claude Code
      // non lo ferma con l'interruzione: non tiene la sessione al lavoro, come nel terminale.
      const quanti = lavori.filter((x) => x['task_type'] === 'local_agent' || x['task_type'] === 'local_workflow').length;
      if (quanti === c.inSfondo) { if (cambiati) this.stato(idSessione, c); return; }
      c.inSfondo = quanti;
      this.stato(idSessione, c);
      if (c.attesaFine) { clearTimeout(c.attesaFine); c.attesaFine = undefined; }
      if (quanti > 0) { if (this.libero(c)) this.segnaLavoro(idSessione, c); return; }
      c.segnoSfondo = 0;
      if (!this.libero(c)) return;
      this.annullaSospesi(c);
      const fine = () => { c.attesaFine = undefined; if (this.conversazioni.get(idSessione) === c && this.libero(c) && c.inSfondo === 0) this.eventi(idSessione, { tipo: 'fine-turno' }); };
      // Fermati dall'utente non hanno altro da dire; finiti da soli, Claude Code di solito riparte per raccontarlo.
      if (c.fermata) { c.fermata = false; fine(); }
      else { c.attesaFine = setTimeout(fine, ATTESA_FINE_MS); c.attesaFine.unref?.(); }
    } else if (sotto === 'status' && m['status'] === 'requesting' && this.libero(c)) this.parteDaSolo(idSessione, c);
    else if (sotto.startsWith('task_') && this.libero(c) && c.inSfondo > 0) this.segnaLavoro(idSessione, c);
  }

  /** Un turno che Claude Code apre da solo, quando un lavoro in background finisce: si vede, e si può fermare. Lo chiude il suo «result». */
  private parteDaSolo(idSessione: string, c: Conversazione): void {
    c.daSolo = true;
    c.fermata = false;
    if (c.attesaFine) { clearTimeout(c.attesaFine); c.attesaFine = undefined; }
    this.stato(idSessione, c);
    this.eventi(idSessione, { tipo: 'strumento' });
  }

  private richiesta(idSessione: string, c: Conversazione, m: Record<string, unknown>): void {
    const id = String(m['request_id'] ?? '');
    const q = (m['request'] && typeof m['request'] === 'object' ? m['request'] : {}) as Record<string, unknown>;
    if (q['subtype'] !== 'can_use_tool') {
      // Richieste che AI Lab non sa servire: si risponde subito, o Claude Code resterebbe ad aspettare.
      this.scrivi(c, { type: 'control_response', response: { subtype: 'error', request_id: id, error: 'Not supported by AI Lab' } });
      return;
    }
    const strumento = String(q['tool_name'] ?? '');
    const input = (q['input'] && typeof q['input'] === 'object' ? q['input'] : {}) as Record<string, unknown>;
    const idStrumento = testo(q['tool_use_id']);
    // A chiedere può essere un subagent o un agente di workflow, anche a turno concluso: lo dice agent_id.
    const idAgente = testo(q['agent_id'], 120);
    const chi = idAgente ? c.trascrizione.nomeAgente(idAgente) || 'subagent' : '';
    c.inSospeso.set(id, { strumento, input, suggerimenti: q['permission_suggestions'] });
    if (strumento === 'AskUserQuestion') c.trascrizione.metti({ tipo: 'domanda', id, idStrumento, domande: domandeDa(input), stato: 'in-attesa', risposte: {} });
    else if (strumento === 'ExitPlanMode') c.trascrizione.metti({ tipo: 'piano', id, idStrumento, testo: typeof input['plan'] === 'string' ? input['plan'] : '', stato: 'in-attesa' });
    else c.trascrizione.metti({ tipo: 'permesso', id, idStrumento, strumento, sintesi: sintesiStrumento(strumento, input), dettaglio: dettaglioStrumento(strumento, input), descrizione: typeof q['description'] === 'string' ? q['description'] : '', sempre: sempreDa(q['permission_suggestions']), chi, stato: 'in-attesa' });
    if (strumento === 'Edit' || strumento === 'Write' || strumento === 'MultiEdit') void this.vediNelFile(idSessione, c, id, idStrumento, strumento, input);
    // A turno concluso la sessione non risulta al lavoro: perché l'attesa si veda, prima deve tornarci.
    if (this.libero(c)) this.eventi(idSessione, { tipo: 'strumento' });
    // Un codice, non una frase: la traduce chi la mostra (banner, notifica).
    this.eventi(idSessione, { tipo: 'attesa', motivo: strumento === 'AskUserQuestion' ? ATTESA_DOMANDA : ATTESA_PERMESSO + strumento });
  }

  /**
   * Una modifica chiesta si mostra dentro il suo file, coi numeri di riga e le righe attorno, come nella CLI.
   * Il file si legge adesso: finché aspetta il permesso non è ancora cambiato. Se non si riesce, resta la forma senza numeri.
   */
  private async vediNelFile(idSessione: string, c: Conversazione, id: string, idStrumento: string, strumento: string, input: Record<string, unknown>): Promise<void> {
    const file = typeof input['file_path'] === 'string' ? input['file_path'] : '';
    if (!file) return;
    const contenuto = await this.leggi(isAbsolute(file) ? file : resolve(c.cartella, file)).catch(() => null);
    if (contenuto === null || this.conversazioni.get(idSessione) !== c) return;
    const dettaglio = dettaglioSulFile(strumento, input, contenuto);
    if (!dettaglio) return;
    // Nel frattempo può essere arrivata la risposta: una richiesta conclusa non si tocca; lo strumento sì, finché lavora.
    const v = c.trascrizione.trova(id);
    if (v?.tipo === 'permesso' && v.stato === 'in-attesa') c.trascrizione.metti({ ...v, dettaglio });
    if (idStrumento) c.trascrizione.dettaglia(idStrumento, dettaglio);
  }

  private annullaSospesi(c: Conversazione): void {
    for (const id of c.inSospeso.keys()) {
      const v = c.trascrizione.trova(id);
      if (v && 'stato' in v && v.stato === 'in-attesa') c.trascrizione.metti({ ...v, stato: 'annullato' } as VoceChat);
    }
    c.inSospeso.clear();
  }

  private scrivi(c: Conversazione, messaggio: unknown): void { c.processo?.scrivi(JSON.stringify(messaggio)); }

  private stato(idSessione: string, c: Conversazione): void {
    for (const a of this.ascoltaStati) a(idSessione, { occupato: !this.libero(c), inSfondo: c.inSfondo, comandi: this.comandiInSfondo(c), compatta: c.compatta });
  }

  /**
   * Il testo che arriva a pezzi va all'interfaccia al più ogni 50 ms, l'avanzamento di un subagent o di un workflow ogni 300;
   * tutto il resto subito, dopo ciò che aspettava. I passi di un subagent vanno solo se l'interfaccia lo sta guardando.
   */
  private consegna(idSessione: string, v: VoceChat, padre: string): void {
    const c = this.conversazioni.get(idSessione);
    // Dei subagent che non si guardano passa solo lo stato dei lavori che lanciano a loro volta: serve a chi è entrato in uno di quelli.
    if (padre && c?.guardato !== padre && !(v.tipo === 'strumento' && v.attivita)) return;
    const chiave = idSessione + '|' + padre + '|' + v.id;
    const pacco = { id: idSessione, voce: v, padre };
    if (v.tipo === 'assistente' && v.inCorso) {
      this.inArrivo.set(chiave, pacco);
      this.orologio ??= setTimeout(() => this.svuota(), INTERVALLO_FLUSSO_MS);
      return;
    }
    if (v.tipo === 'strumento' && v.attivita?.stato === 'in-corso' && c?.avanzano.has(chiave)) {
      this.lenti.set(chiave, pacco);
      this.orologioLento ??= setTimeout(() => this.svuotaLenti(), INTERVALLO_AVANZAMENTO_MS);
      return;
    }
    if (v.tipo === 'strumento' && v.attivita) c?.avanzano.add(chiave);
    this.inArrivo.delete(chiave);
    this.lenti.delete(chiave);
    this.svuota();
    for (const a of this.ascoltaVoci) a(idSessione, v, padre);
  }

  private svuota(): void {
    if (this.orologio) { clearTimeout(this.orologio); this.orologio = undefined; }
    const pronti = [...this.inArrivo.values()];
    this.inArrivo.clear();
    for (const p of pronti) for (const a of this.ascoltaVoci) a(p.id, p.voce, p.padre);
  }

  private svuotaLenti(): void {
    if (this.orologioLento) { clearTimeout(this.orologioLento); this.orologioLento = undefined; }
    const pronti = [...this.lenti.values()];
    this.lenti.clear();
    for (const p of pronti) for (const a of this.ascoltaVoci) a(p.id, p.voce, p.padre);
  }
}
