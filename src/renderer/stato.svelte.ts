import { tick } from 'svelte';
import type { StatoAggiornamentoDto, ComandoSfondoChatDto, InfoChatDto, LivelloAmbienteDto, ConversazioneEsternaDto, ChiavePreferenzaDto, PreferenzeDto, AgentiTrovatiDto, ConsumiOggiDto, CopiaDto, ErroreDto, ProgettoDto, ReportDto, RispostaIpc, SessioneDto, StatoBrowserDto, StatoSessioneDto } from '../presentation/contracts/api';
import { giornoLocale } from './formati';
import { impostaLingua, t } from './i18n.svelte';

export type Dialogo =
  | null
  | { tipo: 'progetto' }
  | { tipo: 'sessione'; idProgetto: string; cartella?: string; /** In un worktree nuovo che nasce da questo ramo. */ partiDa?: { ramo: string; daRemoto: boolean } }
  | { tipo: 'interrompi'; idSessione: string }
  | { tipo: 'elimina-sessione'; idSessione: string }
  | { tipo: 'elimina-sessioni'; ids: string[] }
  | { tipo: 'worktree'; idProgetto: string; poiSessione?: boolean }
  | { tipo: 'rimuovi-worktree'; idProgetto: string; percorso: string }
  | { tipo: 'commit'; nome: string; file: number; conferma: () => void }
  | { tipo: 'togli-progetto'; idProgetto: string }
  | { tipo: 'conferma'; titolo: string; testo: string; pulsante: string; conferma: () => void }
  | { tipo: 'chiusura' }
  | { tipo: 'preferenze' }
  | { tipo: 'ambiente'; livello: LivelloAmbienteDto; nome: string }
  | { tipo: 'pull'; ramo: string; altre: string[]; conferma: () => void }
  | { tipo: 'scorciatoie' }
  | { tipo: 'informazioni' }
  | { tipo: 'non-riprendibile'; nome: string; conferma: () => void }
  | { tipo: 'ripristina'; idSessione: string; file: { percorso: string; aggiunte: number | null; rimozioni: number | null; nuovo: boolean }[]; conferma: () => void };

export interface FileAperto {
  readonly chiave: string;
  readonly idSessione: string;
  readonly percorso: string;
  readonly dallaRadice: boolean;
  modo: 'file' | 'differenze' | 'anteprima';
  /** La riga da mostrare (link «file:riga»); cambia a ogni apertura con una riga. */
  riga?: number;
  /** Cresce a ogni richiesta di andare a una riga, anche la stessa di prima. */
  vaiA?: number;
  /** Modifiche non ancora salvate nell'editor. */
  sporco?: boolean;
  /** Il file è aperto nell'editor. */
  modifica?: boolean;
  /** La versione del file su cui si sta scrivendo (letta all'apertura dell'editor o dopo l'ultimo salvataggio). */
  base?: string;
  /** Il testo non salvato quando l'editor non è a schermo (altra scheda, anteprima). */
  bozza?: string;
}

/** Il menu dei rami aperto su una copia di lavoro; avvia: l'operazione appena confermata, da far partire subito. */
export interface AperturaRami { readonly x: number; readonly y: number; readonly idProgetto: string; readonly percorso: string; readonly ritorno?: HTMLElement; readonly avvia?: 'pull' | 'chiedi-pull' | 'fetch' | { readonly ramo: string } }

/** Apre il menu dei rami sotto il pulsante premuto. */
export function apriMenuRami(sotto: HTMLElement, idProgetto: string, percorso: string, avvia?: AperturaRami['avvia']): void {
  const r = sotto.getBoundingClientRect();
  ui.menuRami = { x: r.left, y: r.bottom + 4, idProgetto, percorso, ritorno: sotto, ...(avvia ? { avvia } : {}) };
}

export type SezioneProgetto = 'riepilogo' | 'note' | 'git' | 'harness' | 'worktree' | 'attivita' | 'impostazioni';
/** Al centro: le sessioni aperte, o la casa di un progetto. */
export type Vista = { tipo: 'sessioni' } | { tipo: 'progetto'; id: string; sezione: SezioneProgetto };

/** Il browser di ogni sessione: se il pannello è aperto e cosa mostra (lo stato arriva dal processo principale). */
export const browser = $state({ aperti: {} as Record<string, boolean>, stati: {} as Record<string, StatoBrowserDto> });

/**
 * In una finestra staccata: la sola sessione che mostra (dall'indirizzo della pagina). Lì niente albero, niente altre schede
 * e niente ricordo delle schede: quello è della finestra principale.
 */
export const SOLO: string | null = (() => { const v = new URLSearchParams(location.search).get('sessione'); return v && /^[A-Za-z0-9-]{1,80}$/.test(v) ? v : null; })();

export const ui = $state({
  /** Nella finestra principale: le sessioni che ora stanno in una finestra loro (la scheda resta, al posto della sessione un segnaposto). */
  staccate: {} as Record<string, true>,
  /** Conversazioni di Claude Code avviate fuori da AI Lab, per progetto (lette quando il progetto è aperto nell'albero o nella casa). */
  esterne: {} as Record<string, ConversazioneEsternaDto[]>,
  progetti: [] as ProgettoDto[],
  sessioni: [] as SessioneDto[],
  copie: {} as Record<string, CopiaDto[]>,
  aperte: [] as string[],
  attiva: null as string | null,
  espansi: {} as Record<string, boolean>,
  dialogo: null as Dialogo,
  vista: { tipo: 'sessioni' } as Vista,
  daAvviare: {} as Record<string, boolean>,
  avviso: null as ErroreDto | null,
  /** Pannelli: a sinistra l'albero, a destra uno strumento della sessione. */
  sinistro: true,
  destro: null as null | 'report' | 'file' | 'commit' | 'sfondo' | 'note' | 'margine',
  /** La cronologia Git in basso. */
  cronologia: false,
  /** Cresce a ogni commit fatto da AI Lab: chi mostra lo stato Git si rilegge. */
  versioneGit: 0,
  /** I file aperti in sola lettura, come schede accanto ai terminali; fileAttivo vince sul terminale. */
  fileAperti: [] as FileAperto[],
  fileAttivo: null as string | null,
  report: null as ReportDto | null,
  oggi: null as ConsumiOggiDto | null,
  /** L'avviso in basso a destra: la sessione che ti aspetta e non stai guardando. */
  fumetto: null as string | null,
  notificheAperte: false,
  massimizzata: false,
  adesso: Date.now(),
  /** Gli agenti trovati nel PATH; null finché non si sa. */
  agenti: null as AgentiTrovatiDto | null,
  /** I modelli da proporre per agente (dal dominio). */
  modelli: {} as Readonly<Record<string, readonly string[]>>,
  /** Le preferenze di AI Lab (percorsi degli agenti, notifiche, terminale). */
  preferenze: null as PreferenzeDto | null,
  menuAperto: false,
  menuRami: null as AperturaRami | null,
  /** I file (percorsi interi) che il pannello Commit deve trovare già scelti: dal riquadro delle modifiche di un turno della chat. */
  daCommettere: null as { idSessione: string; file: string[] } | null,
});

/** Ciò che Claude Code dice di sé nelle sessioni aperte in chat (modello, contesto, consumi): lo scrive la chat, lo legge anche la barra di stato. */
export const infoChat = $state<{ di: Record<string, InfoChatDto> }>({ di: {} });
/** Ciò che ogni sessione in chat ha lasciato in background (comandi di shell, agenti e workflow), per il pannello di destra. */
/** L'aggiornamento di AI Lab: lo stato lo manda il processo principale. */
export const aggiornamento = $state<{ stato: StatoAggiornamentoDto | null }>({ stato: null });

/** Chiede conferma, poi chiude AI Lab e installa la versione già scaricata. */
export function chiediAggiornamento(): void {
  const s = aggiornamento.stato;
  if (s?.fase !== 'pronto') return;
  const vive = ui.sessioni.filter(eViva).length;
  const sporchi = ui.fileAperti.filter((f) => f.sporco).length;
  ui.dialogo = {
    tipo: 'conferma',
    titolo: t('app:aggiornamento.titolo'),
    // Come alla chiusura: i file con modifiche non salvate si perdono, va detto.
    testo: (vive ? t('app:aggiornamento.testoSessioni', { versione: s.versione, count: vive }) : t('app:aggiornamento.testo', { versione: s.versione }))
      + (sporchi ? ' ' + t('app:aggiornamento.nonSalvati', { count: sporchi }) : ''),
    pulsante: t('app:aggiornamento.installa'),
    conferma: () => { ricordaSessioniVive(); window.ade.aggiornamenti.installa(); },
  };
}

export const sfondoChat = $state<{ di: Record<string, { readonly comandi: readonly ComandoSfondoChatDto[]; readonly agenti: number }> }>({ di: {} });

/** Il nome di uno stato di sessione nella lingua in uso. */
/** I workflow di ogni sessione aperta in chat (li scrive la chat, li legge il pannello dei lavori in background). */
export interface WorkflowSessione { readonly idStrumento: string; readonly idCorsa: string; readonly nome: string; readonly stato: string; readonly agenti: number }
export const workflowChat = $state<{ di: Record<string, readonly WorkflowSessione[]> }>({ di: {} });
/** Una pagina di workflow da aprire nella chat della sessione (dal pannello dei lavori in background). */
export const richiestaWorkflow = $state<{ di: (WorkflowSessione & { readonly idSessione: string }) | null }>({ di: null });

export function etichettaStato(stato: StatoSessioneDto): string {
  return t(`stato.${stato}`);
}

export const AGENTI = [
  { id: 'claude', nome: 'Claude Code', lettera: 'C', colore: '#e0b49d' },
  { id: 'codex', nome: 'Codex', lettera: 'X', colore: '#a9c8f8' },
  { id: 'shell', nome: 'PowerShell', lettera: '>', colore: '#c3c7ce' },
] as const;

export function agente(id: string) {
  return AGENTI.find((a) => a.id === id) ?? AGENTI[2];
}

export function eViva(s: SessioneDto): boolean {
  return s.stato === 'al-lavoro' || s.stato === 'ti-aspetta' || s.stato === 'turno-concluso' || s.stato === 'attiva';
}

/** La sessione si mostra in chat: aperta, com'è partita; ferma, come partirà (dalle impostazioni). Solo Claude Code. */
export function inChat(s: SessioneDto): boolean {
  if (s.agente !== 'claude') return false;
  return eViva(s) ? s.interfaccia === 'chat' : ui.preferenze?.interfacciaClaude === 'chat';
}

/** Restituisce il valore, o mostra l'errore e restituisce undefined. */
export function esito<T>(r: RispostaIpc<T>): T | undefined {
  if (r.ok) { ui.avviso = null; return r.valore; }
  ui.avviso = r.errore;
  return undefined;
}

export async function carica(): Promise<void> {
  const [p, s, a, mo, pr] = await Promise.all([window.ade.progetti.elenco(), window.ade.sessioni.elenco(), window.ade.sessioni.agenti(), window.ade.sessioni.modelli(), window.ade.preferenze.leggi()]);
  if (pr.ok) { ui.preferenze = pr.valore; impostaLingua(pr.valore.linguaEffettiva); }
  if (a.ok) ui.agenti = a.valore;
  if (mo.ok) ui.modelli = mo.valore;
  ui.progetti = esito(p) ?? [];
  ui.sessioni = esito(s) ?? [];
  for (const pr of ui.progetti) if (ui.espansi[pr.id] === undefined) ui.espansi[pr.id] = true;
  await caricaCopie();
}

export async function caricaCopie(): Promise<void> {
  const r = await Promise.all(ui.progetti.map((p) => window.ade.versioni.copie(p.id)));
  ui.progetti.forEach((p, i) => { const x = r[i]!; ui.copie[p.id] = x.ok ? x.valore : []; });
}

export async function caricaConsumi(): Promise<void> {
  const giorno = giornoLocale();
  const attiva = ui.attiva;
  const [rep, oggi] = await Promise.all([
    attiva ? window.ade.consumi.report(attiva, giorno) : Promise.resolve(null),
    window.ade.consumi.oggi(giorno),
  ]);
  if (ui.attiva === attiva) ui.report = rep && rep.ok ? rep.valore : null;
  ui.oggi = oggi.ok ? oggi.valore : null;
}

export function aggiornaSessione(s: SessioneDto): void {
  const i = ui.sessioni.findIndex((x) => x.id === s.id);
  const prima = i >= 0 ? ui.sessioni[i] : undefined;
  if (i >= 0) ui.sessioni[i] = s; else ui.sessioni.push(s);
  if (s.stato === 'ti-aspetta' && prima?.stato !== 'ti-aspetta' && s.id !== ui.attiva) ui.fumetto = s.id;
  if (ui.fumetto === s.id && s.stato !== 'ti-aspetta') ui.fumetto = null;
}

// Le schede aperte e le sessioni vive alla chiusura si ricordano: alla riapertura tornano le schede e quelle sessioni ripartono.
const CHIAVE_SCHEDE = 'ailab.schede';
const CHIAVE_RIAVVIO = 'ailab.daRiavviare';
let schedeRipristinate = false;
const leggiLocale = <T>(k: string, vuoto: T): T => { try { return (JSON.parse(localStorage.getItem(k) ?? 'null') as T) ?? vuoto; } catch { return vuoto; } };

/** Dopo carica(): riapre le schede dell'ultima volta e fa ripartire le sessioni che erano vive alla chiusura. */
export function ripristinaSchede(): void {
  if (schedeRipristinate) return;
  if (SOLO) {
    // La finestra staccata non ricorda né salva schede: mostra la sua sessione e basta (schedeRipristinate resta falso).
    if (ui.sessioni.some((s) => s.id === SOLO)) { ui.aperte = [SOLO]; ui.attiva = SOLO; }
    return;
  }
  const salvate = leggiLocale<{ aperte?: string[]; attiva?: string | null }>(CHIAVE_SCHEDE, {});
  const daRiavviare = leggiLocale<string[]>(CHIAVE_RIAVVIO, []);
  localStorage.removeItem(CHIAVE_RIAVVIO);
  const esiste = (id: unknown): id is string => typeof id === 'string' && ui.sessioni.some((s) => s.id === id && !s.archiviata);
  // Prima si segna chi deve partire: il terminale lo legge quando nasce.
  for (const id of daRiavviare.filter(esiste)) { const s = ui.sessioni.find((x) => x.id === id)!; if (!eViva(s)) ui.daAvviare[id] = true; }
  const aperte = [...new Set([...(salvate.aperte ?? []), ...daRiavviare].filter(esiste))];
  for (const id of aperte) if (!ui.aperte.includes(id)) ui.aperte.push(id);
  if (!ui.attiva) ui.attiva = esiste(salvate.attiva) && aperte.includes(salvate.attiva) ? salvate.attiva : aperte[0] ?? null;
  schedeRipristinate = true;
}

/** Salva le schede aperte (lo chiama un effetto a ogni cambio, solo dopo il ripristino). */
export function salvaSchede(): void {
  if (!schedeRipristinate) return;
  localStorage.setItem(CHIAVE_SCHEDE, JSON.stringify({ aperte: [...ui.aperte], attiva: ui.attiva }));
}

/** Alla chiusura della finestra: le sessioni ancora vive ripartiranno alla prossima apertura. */
export function ricordaSessioniVive(): void {
  if (SOLO) return;
  localStorage.setItem(CHIAVE_RIAVVIO, JSON.stringify(ui.sessioni.filter(eViva).map((s) => s.id)));
}

/** Mostra la sessione in una finestra sua: prima la principale smonta terminale o chat, poi nasce la finestra. */
export async function staccaSessione(id: string): Promise<void> {
  if (SOLO || ui.staccate[id] || browser.aperti[id]) { if (ui.staccate[id]) window.ade.sistema.stacca(id); return; }
  ui.staccate[id] = true;
  togliPannello(id);
  await tick();
  window.ade.sistema.stacca(id);
}

export function apri(id: string): void {
  if (SOLO && id !== SOLO) return;
  // Una sessione staccata si guarda nella sua finestra: la si porta davanti (la scheda qui mostra il segnaposto).
  if (ui.staccate[id]) window.ade.sistema.stacca(id);
  ui.vista = { tipo: 'sessioni' };
  if (!ui.aperte.includes(id)) ui.aperte.push(id);
  ui.attiva = id;
  ui.fileAttivo = null;
  if (ui.fumetto === id) ui.fumetto = null;
  const s = ui.sessioni.find((x) => x.id === id);
  if (s) ui.espansi[s.idProgetto] = true;
}

/** La chiave di contesto con cui una chat dice ai testi che contiene di quale sessione sono (per aprirne i file). */
export const SESSIONE_CHAT = Symbol('sessione-chat');

export function apriFile(idSessione: string, percorso: string, dallaRadice: boolean, modo: FileAperto['modo'] = 'file', riga?: number): void {
  const chiave = `${idSessione}|${dallaRadice ? 'r' : 's'}|${percorso}`;
  const c = ui.fileAperti.find((f) => f.chiave === chiave);
  if (c) { c.modo = modo; if (riga) { c.riga = riga; c.vaiA = (c.vaiA ?? 0) + 1; } }
  else ui.fileAperti.push({ chiave, idSessione, percorso, dallaRadice, modo, ...(riga ? { riga, vaiA: 1 } : {}) });
  ui.vista = { tipo: 'sessioni' };
  ui.fileAttivo = chiave;
}

export function chiudiFile(chiave: string): void {
  const i = ui.fileAperti.findIndex((f) => f.chiave === chiave);
  if (i < 0) return;
  const f = ui.fileAperti[i]!;
  if (f.sporco) {
    ui.dialogo = { tipo: 'conferma', titolo: t('sessioni:file.chiudiTitolo', { file: f.percorso.split('/').pop() }), testo: t('sessioni:file.chiudiTesto'), pulsante: t('sessioni:file.chiudiPulsante'), conferma: () => { f.sporco = false; chiudiFile(chiave); } };
    return;
  }
  ui.fileAperti.splice(i, 1);
  if (ui.fileAttivo === chiave) ui.fileAttivo = ui.fileAperti[Math.min(i, ui.fileAperti.length - 1)]?.chiave ?? null;
}

/** Toglie una sessione ferma dall'elenco (la conversazione dell'agente resta). */
export async function togliSessione(id: string): Promise<string | undefined> {
  const r = await window.ade.sessioni.togli(id);
  if (!r.ok) return r.errore.messaggio;
  chiudiScheda(id);
  ui.sessioni = ui.sessioni.filter((s) => s.id !== id);
  return undefined;
}

/** Elimina una voce dell'albero come fa il dialogo: la conversazione esterna si nasconde, la sessione viva si ferma prima. */
export async function eliminaVoce(v: VoceSessione): Promise<string | undefined> {
  if (v.esterna) return nascondiEsterna(v);
  const viva = eViva(v);
  if (viva) {
    const r = await window.ade.sessioni.interrompi(v.id);
    if (!r.ok) return r.errore.messaggio;
  }
  // Il processo può metterci un attimo a chiudersi: finché è vivo, AI Lab rifiuta di toglierla (SES_ «ancora in esecuzione»).
  let e = await togliSessione(v.id);
  for (let i = 0; e && viva && i < 20; i++) { await new Promise((r) => setTimeout(r, 250)); e = await togliSessione(v.id); }
  return e;
}

/** Imposta una preferenza; restituisce il messaggio d'errore, o undefined se è andata. */
export async function impostaPreferenza(chiave: ChiavePreferenzaDto, valore: string): Promise<string | undefined> {
  const r = await window.ade.preferenze.imposta(chiave, valore);
  if (!r.ok) return r.errore.messaggio;
  ui.preferenze = r.valore;
  impostaLingua(r.valore.linguaEffettiva);
  // Un percorso scelto cambia dove AI Lab trova gli agenti.
  if (chiave.startsWith('percorso.')) { const a = await window.ade.sessioni.agenti(); if (a.ok) ui.agenti = a.valore; }
  return undefined;
}

export function chiudiScheda(id: string): void {
  // Nella finestra staccata la scheda è la finestra; nella principale, chiudere la scheda chiude anche la sua finestra.
  if (SOLO) { if (id === SOLO) window.ade.sistema.finestra('chiudi'); return; }
  if (ui.staccate[id]) window.ade.sistema.riporta(id);
  togliPannello(id);
  const i = ui.aperte.indexOf(id);
  if (i < 0) return;
  ui.aperte.splice(i, 1);
  if (ui.attiva === id) ui.attiva = ui.aperte[Math.min(i, ui.aperte.length - 1)] ?? null;
}

/** Salta alla prossima sessione nello stato dato, dopo quella attiva. */
export function prossimaIn(stato: StatoSessioneDto): void {
  const elenco = ui.sessioni.filter((s) => s.stato === stato).sort((a, b) => a.statoDal.localeCompare(b.statoDal));
  if (elenco.length === 0) return;
  const i = elenco.findIndex((s) => s.id === ui.attiva);
  apri(elenco[(i + 1) % elenco.length]!.id);
}

/** La copia di lavoro in cui lavora una sessione. */
export function copiaDi(s: SessioneDto): CopiaDto | undefined {
  const copie = ui.copie[s.idProgetto] ?? [];
  return copie.find((c) => c.sessioni.includes(s.id)) ?? copie.find((c) => c.principale);
}

/** Mostra o nasconde un pannello della sessione. Dalla casa del progetto lì non si vedrebbe: si torna alla sessione e lo si mostra. */
export function pannelloSessione(quale: NonNullable<typeof ui.destro> | 'cronologia'): void {
  const nascosto = ui.vista.tipo === 'progetto';
  if (nascosto) ui.vista = { tipo: 'sessioni' };
  if (quale === 'cronologia') ui.cronologia = nascosto || !ui.cronologia;
  else ui.destro = !nascosto && ui.destro === quale ? null : quale;
}

/** Il progetto di cui si sta guardando la casa, o quello della sessione in primo piano. */
export function progettoInVista(): ProgettoDto | undefined {
  const id = ui.vista.tipo === 'progetto' ? ui.vista.id : ui.sessioni.find((s) => s.id === ui.attiva)?.idProgetto;
  return id ? ui.progetti.find((p) => p.id === id) : undefined;
}

/** La copia di lavoro di cui la barra del titolo dice il ramo: nella casa del progetto è la cartella principale. */
export function copiaInVista(): CopiaDto | undefined {
  if (ui.vista.tipo === 'progetto') { const id = ui.vista.id; return (ui.copie[id] ?? []).find((c) => c.principale); }
  const s = ui.sessioni.find((x) => x.id === ui.attiva);
  return s ? copiaDi(s) : undefined;
}

/** Una riga dell'elenco delle sessioni: una sessione di AI Lab, o una conversazione di Claude Code trovata sul disco
 *  (avviata da un terminale qualsiasi) che diventa una sessione di AI Lab la prima volta che la apri. Si mostrano uguali. */
export type VoceSessione = SessioneDto & { readonly esterna?: ConversazioneEsternaDto };

const PREFISSO_ESTERNA = 'est:';

function daEsterna(idProgetto: string, c: ConversazioneEsternaDto): VoceSessione {
  const quando = c.ultimo ?? c.inizio ?? new Date(0).toISOString();
  return {
    id: PREFISSO_ESTERNA + c.id, idProgetto, nome: c.titolo || t('sessioni:esterna.senzaTesto'), agente: 'claude', cartella: c.cartella, stato: 'da-riprendere',
    statoDal: quando, motivo: null, riprendibile: true, modello: '', argomenti: '', fissata: false, archiviata: false, creataIl: c.inizio ?? quando, esterna: c,
  };
}

/** Le sessioni del progetto, comprese le conversazioni trovate sul disco. */
export function sessioniDi(idProgetto: string): VoceSessione[] {
  return [...ui.sessioni.filter((s) => s.idProgetto === idProgetto), ...(ui.esterne[idProgetto] ?? []).map((c) => daEsterna(idProgetto, c))];
}

/** La voce con quell'id, anche se è una conversazione trovata sul disco. */
export function voce(id: string): VoceSessione | undefined {
  if (!id.startsWith(PREFISSO_ESTERNA)) return ui.sessioni.find((s) => s.id === id);
  const idc = id.slice(PREFISSO_ESTERNA.length);
  for (const [idProgetto, elenco] of Object.entries(ui.esterne)) { const c = elenco.find((x) => x.id === idc); if (c) return daEsterna(idProgetto, c); }
  return undefined;
}

/** Apre una voce: una conversazione trovata sul disco diventa prima una sessione di AI Lab. */
export function apriVoce(v: VoceSessione): void {
  const c = v.esterna;
  if (!c) { apri(v.id); return; }
  const porta = async () => {
    const nome = c.titolo.length > 40 ? c.titolo.slice(0, 39).trimEnd() + '…' : (c.titolo || t('sessioni:esterna.nomePredefinito'));
    const s = esito(await window.ade.sessioni.riprendiConversazione(v.idProgetto, c.id, nome));
    if (!s) return;
    aggiornaSessione(s);
    ui.esterne[v.idProgetto] = (ui.esterne[v.idProgetto] ?? []).filter((x) => x.id !== c.id);
    apri(s.id);
  };
  // Scritta negli ultimi minuti: può essere ancora aperta in un terminale, e due Claude Code sulla stessa conversazione si pestano i piedi.
  if (c.ultimo && Date.now() - Date.parse(c.ultimo) < 3 * 60_000) {
    ui.dialogo = { tipo: 'conferma', titolo: t('sessioni:esterna.apriTitolo', { nome: v.nome }), testo: t('sessioni:esterna.apriTesto'), pulsante: t('sessioni:esterna.apriPulsante'), conferma: () => void porta() };
    return;
  }
  void porta();
}

/** Rinomina una voce. Una conversazione trovata sul disco entra in AI Lab col nuovo nome, senza aprirsi. Restituisce l'errore, se c'è. */
export async function rinominaVoce(v: VoceSessione, nome: string): Promise<string | undefined> {
  const pulito = nome.trim();
  if (!pulito || pulito === v.nome) return undefined;
  if (v.esterna) {
    const c = v.esterna;
    const r = await window.ade.sessioni.riprendiConversazione(v.idProgetto, c.id, pulito);
    if (!r.ok) return r.errore.messaggio;
    aggiornaSessione(r.valore);
    ui.esterne[v.idProgetto] = (ui.esterne[v.idProgetto] ?? []).filter((x) => x.id !== c.id);
    return undefined;
  }
  const r = await window.ade.sessioni.rinomina(v.id, pulito);
  if (!r.ok) return r.errore.messaggio;
  aggiornaSessione(r.valore);
  return undefined;
}

/** Fissa o toglie dalle fissate. Una conversazione trovata sul disco entra prima in AI Lab (senza aprirsi). */
export async function fissaVoce(v: VoceSessione, fissata: boolean): Promise<void> {
  const id = await idDaVoce(v);
  if (!id) return;
  const s = esito(await window.ade.sessioni.fissa(id, fissata));
  if (s) aggiornaSessione(s);
}

/** Archivia o toglie dall'archivio. Una conversazione trovata sul disco entra prima in AI Lab (senza aprirsi). */
export async function archiviaVoce(v: VoceSessione, archiviata: boolean): Promise<void> {
  const id = await idDaVoce(v);
  if (!id) return;
  const s = esito(await window.ade.sessioni.archivia(id, archiviata));
  if (s) aggiornaSessione(s);
}

/** L'id della sessione di una voce: una conversazione trovata sul disco diventa prima una sessione. */
async function idDaVoce(v: VoceSessione): Promise<string | undefined> {
  if (!v.esterna) return v.id;
  const c = v.esterna;
  const nome = c.titolo.length > 40 ? c.titolo.slice(0, 39).trimEnd() + '…' : (c.titolo || t('sessioni:esterna.nomePredefinito'));
  const s = esito(await window.ade.sessioni.riprendiConversazione(v.idProgetto, c.id, nome));
  if (!s) return undefined;
  aggiornaSessione(s);
  ui.esterne[v.idProgetto] = (ui.esterne[v.idProgetto] ?? []).filter((x) => x.id !== c.id);
  return s.id;
}

/** Quante note di progetto hanno testo non salvato (le conta la sezione Note): la chiusura di AI Lab lo dice. */
export const noteNonSalvate = $state({ n: 0 });
/** Salva subito le note in sospeso e dice quante restano non salvate (la registra la sezione Note finché è montata). */
export const svuotaNote: { f: (() => Promise<number>) | null } = { f: null };

/** La vista divisa: più sessioni visibili insieme nell'area centrale (al massimo 4), in colonne o in righe. */
export const divisione = $state<{ pannelli: string[]; verso: 'colonne' | 'righe'; quote: number[] }>({ pannelli: [], verso: 'colonne', quote: [] });
export const MASSIMO_PANNELLI = 4;
const quoteUguali = (n: number) => Array.from({ length: n }, () => 1 / n);
/** Aggiunge una sessione come nuovo pannello, a destra salvo richiesta; senza vista divisa, la crea accanto alla sessione attiva.
 *  Se è già un pannello e si chiede un lato, la sposta a quel capo. */
export function affianca(id: string, lato?: 'sinistra' | 'destra'): void {
  if (divisione.pannelli.includes(id)) {
    if (lato) {
      const resto = divisione.pannelli.filter((x) => x !== id);
      divisione.pannelli = lato === 'sinistra' ? [id, ...resto] : [...resto, id];
      divisione.quote = quoteUguali(divisione.pannelli.length);
    }
    ui.attiva = id; ui.fileAttivo = null; return;
  }
  const base = divisione.pannelli.length ? divisione.pannelli : [compagnaDi(id)].filter((x) => x !== undefined);
  if (!base.length || base.length >= MASSIMO_PANNELLI) return;
  divisione.pannelli = lato === 'sinistra' ? [id, ...base] : [...base, id];
  divisione.quote = quoteUguali(divisione.pannelli.length);
  apri(id);
}
export function togliPannello(id: string): void {
  const resto = divisione.pannelli.filter((x) => x !== id);
  divisione.pannelli = resto.length >= 2 ? resto : [];
  divisione.quote = quoteUguali(divisione.pannelli.length);
}
export function chiudiDivisione(): void { divisione.pannelli = []; divisione.quote = []; }
/** Si può affiancare: c'è un'altra sessione con cui dividere e resta posto (o è già un pannello, e allora si sposta). */
export function puoAffiancare(id: string): boolean {
  if (SOLO || ui.staccate[id]) return false;
  if (divisione.pannelli.includes(id)) return true;
  return divisione.pannelli.length ? divisione.pannelli.length < MASSIMO_PANNELLI : compagnaDi(id) !== undefined;
}
/** Con chi dividere, senza vista divisa: la sessione in primo piano o, se è lei stessa, la scheda di sessione più vicina. */
function compagnaDi(id: string): string | undefined {
  if (ui.attiva && ui.attiva !== id && ui.aperte.includes(ui.attiva)) return ui.attiva;
  const i = ui.aperte.indexOf(id);
  return ui.aperte[i - 1] ?? ui.aperte.find((x) => x !== id);
}

/** Riordino delle schede: sessioni e file stanno in due file separate; `a` è la posizione d'arrivo, contata prima di togliere la scheda. */
function sposta<T>(v: T[], da: number, a: number): void {
  if (da < 0) return;
  const dove = Math.max(0, Math.min(a > da ? a - 1 : a, v.length - 1));
  if (dove === da) return;
  const [x] = v.splice(da, 1);
  v.splice(dove, 0, x!);
}
export function spostaSessione(id: string, a: number): void { sposta(ui.aperte, ui.aperte.indexOf(id), a); }
export function spostaFile(chiave: string, a: number): void { sposta(ui.fileAperti, ui.fileAperti.findIndex((f) => f.chiave === chiave), a); }
/** Di un passo a sinistra (-1) o a destra (+1). */
export function spostaDiUno(tipo: 'sessione' | 'file', chiave: string, verso: -1 | 1): void {
  if (tipo === 'sessione') { const i = ui.aperte.indexOf(chiave); if (i >= 0) spostaSessione(chiave, verso < 0 ? i - 1 : i + 2); }
  else { const i = ui.fileAperti.findIndex((f) => f.chiave === chiave); if (i >= 0) spostaFile(chiave, verso < 0 ? i - 1 : i + 2); }
}

/** Quali sessioni mostra l'albero. Si ricorda fra un'apertura e l'altra. */
export type FiltroSessioni = 'tutte' | 'attive' | 'aspettano' | 'archiviate';
const CHIAVE_FILTRO = 'ailab.filtroSessioni';
export const filtro = $state<{ valore: FiltroSessioni }>({ valore: (['tutte', 'attive', 'aspettano', 'archiviate'] as const).find((x) => x === localStorage.getItem(CHIAVE_FILTRO)) ?? 'tutte' });
export function impostaFiltro(f: FiltroSessioni): void { filtro.valore = f; localStorage.setItem(CHIAVE_FILTRO, f); }
/** Attiva = il suo processo è vivo (al lavoro, ti aspetta, turno concluso, shell aperta). */
export function passaFiltro(s: VoceSessione, f: FiltroSessioni = filtro.valore): boolean {
  // Le archiviate si vedono solo col loro filtro; le fissate sempre (non possono essere archiviate).
  if (f === 'archiviate') return s.archiviata === true;
  if (s.archiviata) return false;
  if (s.fissata) return true;
  return f === 'tutte' ? true : f === 'aspettano' ? s.stato === 'ti-aspetta' : eViva(s);
}

/** Elimina da AI Lab una conversazione trovata sul disco e mai aperta: il registro resta. */
export async function nascondiEsterna(v: VoceSessione): Promise<string | undefined> {
  if (!v.esterna) return undefined;
  const r = await window.ade.sessioni.nascondiConversazione(v.idProgetto, v.esterna.id);
  if (!r.ok) return r.errore.messaggio;
  ui.esterne[v.idProgetto] = (ui.esterne[v.idProgetto] ?? []).filter((x) => x.id !== v.esterna!.id);
  return undefined;
}

/** Rilegge le conversazioni avviate fuori da AI Lab nelle cartelle del progetto. */
export async function caricaEsterne(idProgetto: string): Promise<void> {
  const r = await window.ade.sessioni.conversazioniEsterne(idProgetto);
  if (r.ok) ui.esterne[idProgetto] = r.valore;
}

export function apriProgetto(id: string, sezione: SezioneProgetto = 'riepilogo'): void {
  // La finestra staccata mostra solo la sua sessione.
  if (SOLO) return;
  ui.vista = { tipo: 'progetto', id, sezione };
  ui.espansi[id] = true;
}
