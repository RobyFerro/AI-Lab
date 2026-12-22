import type { AgenteWorkflowChat, AttivitaChat, DettaglioStrumento, DettaglioWorkflowChat, DomandaChat, StatoSfondoChat, VoceChat } from '../../../application/Sessioni/IChat';
import { fileScritto, modificaDaPatch, modificaDaTesti } from './ModificheChat';

// Traduce l'uscita di Claude Code in modalità programmatica (--output-format stream-json) e le righe del suo registro .jsonl
// nelle voci della chat. Il formato non è documentato: si legge solo ciò che si conosce e il resto si ignora.
// Provato con Claude Code 2.1.352 il 2026-12-18; subagent, workflow e lavori in background il 2026-12-19;
// comandi con la barra, comandi di shell in background e immagini con la 2.1.353 il 2026-12-19.

/** Oltre queste voci si tengono solo le ultime: una conversazione lunga non deve gonfiare la memoria. */
export const MAX_VOCI = 600;
const MAX_TESTO = 200_000;
const MAX_USCITA = 8_000;
const MAX_DETTAGLIO = 20_000;
/** Quante trascrizioni di subagent restano in memoria: le più vecchie si lasciano andare (stanno nel loro registro). */
const MAX_FIGLI = 40;
const MAX_AGENTI = 400;
/** Quante immagini di un messaggio si mostrano in piccolo. */
const MAX_IMMAGINI = 20;

/** Un'immagine in piccolo (data URL) dai suoi byte in base64; vuoto se non si riesce. La fa chi sa leggere le immagini. */
export type Miniatura = (tipo: string, dati: string) => string;
/** Il modello che Claude Code dichiara per ciò che risponde di suo, senza chiamare un modello. */
const DI_CLAUDE_CODE = '<synthetic>';
const campoXml = (t: string, nome: string): string | undefined => new RegExp('<' + nome + '>([^]*?)</' + nome + '>').exec(t)?.[1];

const tronca = (s: string, n: number) => (s.length > n ? s.slice(0, n) + '\n…' : s);
const testo = (v: unknown) => (typeof v === 'string' ? v : '');
const numero = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
const unaRiga = (v: unknown, n = 300) => testo(v).replace(/\s+/g, ' ').trim().slice(0, n);
type Oggetto = Record<string, unknown>;
const oggetto = (v: unknown): Oggetto => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Oggetto) : {});
type Strumento = Extract<VoceChat, { tipo: 'strumento' }>;

/**
 * Come Claude Code scrive il risultato di uno strumento che l'utente ha rifiutato o fermato, e come introduce ciò che l'utente ha detto.
 * AI Lab rifiuta con le stesse parole: così Claude prende il motivo come detto da te, e non come uscita dello strumento (di cui non si fida).
 */
const RIFIUTO_DI_CLAUDE_CODE = "The user doesn't want to proceed with this tool use.";
const RIFIUTO_SPIEGATO = RIFIUTO_DI_CLAUDE_CODE + ' The tool use was rejected (eg. if it was a file edit, the new_string was NOT written to the file).';
const DETTO_DALL_UTENTE = 'the user said:';
export const RIFIUTO_SENZA_MOTIVO = RIFIUTO_SPIEGATO + ' STOP what you are doing and wait for the user to tell you how to proceed.';
export const rifiutoConMotivo = (motivo: string): string => RIFIUTO_SPIEGATO + ' To tell you how to proceed, ' + DETTO_DALL_UTENTE + '\n' + motivo;

/** Gli strumenti che affidano il lavoro a un subagent. */
const E_AGENTE = /^(Agent|Task)$/;
/** Il nome di un workflow: quello chiesto, o quello che il suo script dichiara. */
const nomeWorkflow = (input: Oggetto): string => unaRiga(input['name'], 80) || (/\bname:\s*['"]([^'"\n]{1,80})['"]/.exec(testo(input['script']))?.[1] ?? '');

/** Una riga di sintesi per lo strumento, come nella CLI: il comando, il file, lo schema cercato. */
export function sintesiStrumento(nome: string, input: Oggetto): string {
  const primo = (...k: string[]) => k.map((x) => input[x]).find((v) => typeof v === 'string' && v) as string | undefined;
  const s = nome === 'Bash' || nome === 'PowerShell' ? primo('command')
    : /^(Read|Write|Edit|MultiEdit|NotebookEdit)$/.test(nome) ? primo('file_path', 'notebook_path')
      : /^(Grep|Glob)$/.test(nome) ? primo('pattern')
        : /^(WebFetch)$/.test(nome) ? primo('url')
          : /^(WebSearch)$/.test(nome) ? primo('query')
            : E_AGENTE.test(nome) ? primo('description')
              : nome === 'Workflow' ? nomeWorkflow(input)
                : nome === 'AskUserQuestion' ? testo(oggetto((Array.isArray(input['questions']) ? input['questions'] : [])[0])['question'])
                  : primo('description', 'command', 'file_path', 'url', 'query', 'pattern', 'prompt');
  return (s ?? '').replace(/\s+/g, ' ').trim().slice(0, 300);
}

export function dettaglioStrumento(nome: string, input: Oggetto): DettaglioStrumento {
  if ((nome === 'Bash' || nome === 'PowerShell') && typeof input['command'] === 'string') return { tipo: 'comando', comando: tronca(input['command'], MAX_DETTAGLIO), descrizione: testo(input['description']).replace(/\s+/g, ' ').trim().slice(0, 200) };
  // Di una modifica, finché non la si confronta col file, si sa solo cosa toglie e cosa mette: si mostra quello, riga per riga e senza numeri.
  if (nome === 'Edit' && typeof input['file_path'] === 'string') return { tipo: 'modifica', file: input['file_path'], ...modificaDaTesti(testo(input['old_string']), testo(input['new_string']), input['file_path'], false) };
  if (nome === 'MultiEdit' && typeof input['file_path'] === 'string' && Array.isArray(input['edits'])) {
    const file = input['file_path'];
    const parti = input['edits'].map(oggetto).map((c) => modificaDaTesti(testo(c['old_string']), testo(c['new_string']), file, false));
    return { tipo: 'modifica', file, pezzi: parti.flatMap((m) => m.pezzi), aggiunte: parti.reduce((n, m) => n + m.aggiunte, 0), tolte: parti.reduce((n, m) => n + m.tolte, 0), altre: parti.reduce((n, m) => n + m.altre, 0) };
  }
  if (nome === 'Write' && typeof input['file_path'] === 'string') return fileScritto(input['file_path'], testo(input['content']), false);
  // Un workflow è il suo script: si mostra come un file, non come dati.
  if (nome === 'Workflow' && typeof input['script'] === 'string') return fileScritto((nomeWorkflow(input) || 'workflow') + '.js', input['script'], false);
  let json = '';
  try { json = JSON.stringify(input, null, 2); } catch { /* niente dettaglio */ }
  return { tipo: 'json', testo: tronca(json, MAX_DETTAGLIO) };
}

function testoRisultato(c: unknown): string {
  if (typeof c === 'string') return c;
  if (Array.isArray(c)) return c.map((x) => (oggetto(x)['type'] === 'text' ? testo(oggetto(x)['text']) : '')).filter(Boolean).join('\n');
  return '';
}

/**
 * A lavoro fatto Claude Code dice com'è cambiato il file: i pezzi coi numeri di riga veri e le righe attorno (structuredPatch).
 * Vale per ogni strumento che lo porta, e anche per un file riscritto da capo. Il file com'era (originalFile) non entra nella voce.
 */
function dettaglioDopo(prima: DettaglioStrumento, dato: Oggetto): DettaglioStrumento {
  const file = testo(dato['filePath']) || (prima.tipo === 'modifica' || prima.tipo === 'file' ? prima.file : '');
  if (file && Array.isArray(dato['structuredPatch']) && dato['structuredPatch'].length) {
    const m = modificaDaPatch(dato['structuredPatch'], dato['originalFile'], file);
    if (m.pezzi.length) return { tipo: 'modifica', file, ...m };
  }
  return prima.tipo === 'file' && dato['type'] === 'create' ? { ...prima, nuovo: true } : prima;
}

export function domandeDa(input: Oggetto): DomandaChat[] {
  const qs = Array.isArray(input['questions']) ? input['questions'] : [];
  return qs.map((q) => {
    const o = oggetto(q);
    const opzioni = (Array.isArray(o['options']) ? o['options'] : []).map((x) => ({ etichetta: testo(oggetto(x)['label']), descrizione: testo(oggetto(x)['description']) }));
    return { domanda: testo(o['question']), titolo: testo(o['header']), multipla: o['multiSelect'] === true, opzioni };
  }).filter((d) => d.domanda);
}

const ATTIVITA_VUOTA: AttivitaChat = { tipo: 'agente', stato: 'in-corso', inSfondo: false, nome: '', descrizione: '', compito: '', ora: '', strumenti: 0, token: 0, durataMs: 0, relazione: '', rif: '', agenti: [] };

/** Uno strumento che affida il lavoro ad altri nasce già con la sua attività: il resto lo racconta Claude Code strada facendo. */
function attivitaIniziale(nome: string, input: Oggetto): AttivitaChat | undefined {
  if (E_AGENTE.test(nome)) return { ...ATTIVITA_VUOTA, inSfondo: input['run_in_background'] === true, nome: unaRiga(input['subagent_type'], 80), descrizione: unaRiga(input['description']), compito: tronca(testo(input['prompt']), MAX_DETTAGLIO) };
  if (nome === 'Workflow') return { ...ATTIVITA_VUOTA, tipo: 'workflow', inSfondo: true, nome: nomeWorkflow(input) };
  return undefined;
}

/** Come Claude Code chiama la fine di un lavoro (completed, failed, killed, stopped). */
function statoAttivita(s: unknown): StatoSfondoChat | undefined {
  const x = testo(s);
  if (x === 'completed') return 'finito';
  if (x === 'failed' || x === 'error') return 'fallito';
  if (x === 'killed' || x === 'stopped' || x === 'cancelled' || x === 'canceled') return 'fermato';
  return undefined;
}

const conConsumi = (a: AttivitaChat, uso: Oggetto): AttivitaChat => ({ ...a, strumenti: numero(uso['tool_uses']) ?? a.strumenti, token: numero(uso['total_tokens']) ?? a.token, durataMs: numero(uso['duration_ms']) ?? a.durataMs });

/**
 * Un lavoro concluso non ha più agenti all'opera: quelli rimasti a metà sono stati fermati con lui.
 * Fermato dall'utente, Claude Code dà per falliti gli agenti che stavano lavorando: non hanno sbagliato, sono stati fermati.
 */
function chiusa(a: AttivitaChat): AttivitaChat {
  if (a.stato === 'in-corso') return a;
  const aMeta = (g: AgenteWorkflowChat) => g.stato === 'in-corso' || g.stato === 'in-coda' || (a.stato === 'fermato' && g.stato === 'fallito');
  return a.agenti.some(aMeta) ? { ...a, agenti: a.agenti.map((g) => (aMeta(g) ? { ...g, stato: 'fermato' as const } : g)) } : a;
}

/**
 * Gli agenti di un workflow da come li racconta Claude Code. L'elenco arriva intero o in parte (e a volte solo il conto degli
 * strumenti di un agente): si aggiorna per indice, senza perdere chi non è nominato.
 */
export function agentiDaAvanzamento(prima: readonly AgenteWorkflowChat[], avanzamento: unknown, chiamate?: unknown): AgenteWorkflowChat[] {
  const per = new Map(prima.map((a) => [a.indice, a]));
  for (const x of Array.isArray(avanzamento) ? avanzamento : []) {
    const o = oggetto(x);
    const indice = numero(o['index']);
    if (o['type'] !== 'workflow_agent' || indice === undefined) continue;
    const p = per.get(indice);
    const id = unaRiga(o['agentId'], 80) || p?.id || '';
    const stato = testo(o['state']);
    per.set(indice, {
      indice, id,
      etichetta: unaRiga(o['label'], 200) || p?.etichetta || '',
      fase: unaRiga(o['phaseTitle'], 120) || p?.fase || '',
      modello: unaRiga(o['model'], 80) || p?.modello || '',
      stato: stato === 'done' ? 'finito' : /fail|error/.test(stato) ? 'fallito' : /cancel|kill|stop|skip|abort/.test(stato) ? 'fermato' : id ? 'in-corso' : 'in-coda',
      ultimoStrumento: unaRiga(o['lastToolName'], 80) || p?.ultimoStrumento || '',
      strumenti: numero(o['toolCalls']) ?? p?.strumenti ?? 0,
      token: numero(o['tokens']) ?? p?.token ?? 0,
      durataMs: numero(o['durationMs']) ?? p?.durataMs ?? 0,
      compito: tronca(testo(o['promptPreview']), 600) || p?.compito || '',
      anteprima: tronca(testo(o['resultPreview']), 600) || p?.anteprima || '',
    });
  }
  for (const x of Array.isArray(chiamate) ? chiamate : []) {
    const o = oggetto(x);
    const p = per.get(numero(o['index']) ?? -1);
    const n = numero(o['toolCalls']);
    if (p && n !== undefined) per.set(p.indice, { ...p, strumenti: n });
  }
  return [...per.values()].sort((a, b) => a.indice - b.indice).slice(0, MAX_AGENTI);
}

/** Com'è andato un workflow, dal file che Claude Code gli tiene accanto al registro (workflows/<corsa>.json). */
export function attivitaDaStatoWorkflow(prima: AttivitaChat, salvato: unknown): AttivitaChat {
  const o = oggetto(salvato);
  return chiusa({
    ...prima,
    stato: statoAttivita(o['status']) ?? prima.stato,
    nome: unaRiga(o['workflowName'], 80) || prima.nome,
    descrizione: unaRiga(o['summary']) || prima.descrizione,
    strumenti: numero(o['totalToolCalls']) ?? prima.strumenti,
    token: numero(o['totalTokens']) ?? prima.token,
    durataMs: numero(o['durationMs']) ?? prima.durataMs,
    agenti: agentiDaAvanzamento(prima.agenti, o['workflowProgress']),
  });
}

/** Quanto si tiene di ciò che un workflow ha salvato: è testo dello script e dei suoi agenti, e va a schermo così com'è (mai come HTML). */
const MAX_FASI = 50, MAX_LOG = 500, MAX_RIGA_LOG = 2000, MAX_RISULTATO = 60_000;

/** Il dettaglio di un workflow dal file che Claude Code gli tiene accanto al registro. */
export function dettaglioDaStatoWorkflow(salvato: unknown): DettaglioWorkflowChat {
  const o = oggetto(salvato);
  const fasi = (Array.isArray(o['phases']) ? o['phases'] : []).slice(0, MAX_FASI).map((x) => { const f = oggetto(x); return { titolo: unaRiga(f['title'], 120), dettaglio: tronca(testo(f['detail']), 2000) }; }).filter((f) => f.titolo);
  const log = (Array.isArray(o['logs']) ? o['logs'] : []).slice(-MAX_LOG).map((x) => tronca(typeof x === 'string' ? x : JSON.stringify(x) ?? '', MAX_RIGA_LOG));
  const r = o['result'];
  const risultato = r === undefined || r === null ? '' : tronca(typeof r === 'string' ? r : JSON.stringify(r, null, 2) ?? '', MAX_RISULTATO);
  return { stato: statoAttivita(o['status']) ?? null, riepilogo: tronca(testo(o['summary']), 4000), fasi, log, risultato, agenti: agentiDaAvanzamento([], o['workflowProgress']) };
}

/** Il compito di un agente di workflow arriva dentro una cornice di servizio, rientrato di due spazi: resta il compito. */
const CORNICE_COMPITO = 'The computed task text follows:';
function compitoPulito(t: string): string {
  if (!t.startsWith('[Workflow harness')) return t;
  const i = t.indexOf(CORNICE_COMPITO);
  return i < 0 ? t : t.slice(i + CORNICE_COMPITO.length).replace(/^\r?\n/, '').replace(/^ {2}/gm, '');
}

/**
 * Le voci di una conversazione, costruite riga per riga. Ogni voce cambiata passa a «cambia» (per l'interfaccia).
 * I passi dei subagent (parent_tool_use_id) non entrano nella conversazione: ognuno ha la sua trascrizione, legata allo
 * strumento che l'ha lanciato, e nella conversazione si vede quello strumento con lo stato del lavoro (attivita).
 */
export class TrascrizioneChat {
  private voci: VoceChat[] = [];
  /** Testo in arrivo a pezzi: chiave messaggio:blocco → id della voce. */
  private readonly flussi = new Map<string, string>();
  /** Voci di testo già confermate dal messaggio completo. */
  private readonly confermate = new Set<string>();
  private ultimoMessaggio = '';
  private progressivo = 0;
  /** Rileggendo il registro: quando è partito il turno che si sta leggendo, e l'ultimo segno di Claude (millisecondi). */
  private turnoLetto = { da: 0, a: 0 };
  /** Le domande e i piani visti passare come strumenti: servono a ricostruirli quando arriva il risultato. */
  private readonly domande = new Map<string, DomandaChat[]>();
  private readonly piani = new Map<string, string>();
  /** Solo nella conversazione: le trascrizioni dei subagent per strumento (anche di quelli lanciati da un altro subagent). */
  private readonly figli = new Map<string, TrascrizioneChat>();
  /** Solo nella conversazione: lavoro di Claude Code (task_id) → lo strumento che l'ha lanciato. */
  private readonly compiti = new Map<string, string>();
  /** Solo nella conversazione: lavori annunciati prima che si veda il loro strumento. */
  private readonly inAttesa = new Map<string, AttivitaChat>();
  /** Solo nella conversazione: i lavori che sono comandi di shell (possono passare in background anche dopo). */
  private readonly comandi = new Set<string>();

  /**
   * padre: lo strumento che ha lanciato il subagent di cui questa è la trascrizione; vuoto per la conversazione.
   * radice: la conversazione a cui il subagent appartiene.
   */
  constructor(private readonly cambia: (v: VoceChat, padre: string) => void = () => undefined, private readonly padre = '', private readonly radice?: TrascrizioneChat, private readonly miniatura: Miniatura = () => '') {}

  elenco(): VoceChat[] { return [...this.voci]; }
  trova(id: string): VoceChat | undefined { return this.voci.find((v) => v.id === id); }
  /** Lo strumento con questo id, nella conversazione o dentro un subagent. */
  strumento(id: string): Strumento | undefined {
    for (const t of [this, ...this.figli.values()]) { const v = t.trova(id); if (v?.tipo === 'strumento') return v; }
    return undefined;
  }
  /** Cosa fa uno strumento ancora al lavoro, detto meglio di prima (una modifica vista dentro il suo file). A lavoro fatto non si tocca: vale ciò che dice il risultato. */
  dettaglia(id: string, dettaglio: DettaglioStrumento): void {
    for (const t of [this, ...this.figli.values()]) {
      const v = t.trova(id);
      if (v?.tipo !== 'strumento') continue;
      if (v.stato === 'in-corso' && !v.attivita) t.metti({ ...v, dettaglio });
      return;
    }
  }
  /** La trascrizione del subagent lanciato da questo strumento, se i suoi passi sono passati di qui. */
  figlio(idStrumento: string): TrascrizioneChat | undefined { return this.figli.get(idStrumento); }
  /** Lo strumento che ha lanciato questo lavoro di Claude Code (un comando in background, un subagent). */
  strumentoDiLavoro(idLavoro: string): Strumento | undefined {
    const id = this.compiti.get(idLavoro);
    return id ? this.strumento(id) : undefined;
  }

  private figlioDi(idStrumento: string): TrascrizioneChat {
    let f = this.figli.get(idStrumento);
    if (!f) {
      f = new TrascrizioneChat(this.cambia, idStrumento, this, this.miniatura);
      this.figli.set(idStrumento, f);
      if (this.figli.size > MAX_FIGLI) this.figli.delete(this.figli.keys().next().value as string);
    }
    return f;
  }

  metti(v: VoceChat): void {
    const i = this.voci.findIndex((x) => x.id === v.id);
    if (i >= 0) this.voci[i] = v;
    else {
      this.voci.push(v);
      if (this.voci.length > MAX_VOCI) this.voci.splice(0, this.voci.length - MAX_VOCI);
    }
    this.cambia(v, this.padre);
  }

  utente(testoUtente: string, immagini: readonly string[] = []): VoceChat {
    const v: VoceChat = { tipo: 'utente', id: 'u-' + Date.now().toString(36) + '-' + this.progressivo++, testo: tronca(testoUtente, MAX_TESTO), ...(immagini.length ? { immagini: immagini.slice(0, MAX_IMMAGINI) } : {}) };
    this.metti(v);
    return v;
  }

  avviso(codice: 'interrotto' | 'errore' | 'uscita' | 'compattata' | 'non-cambiato' | 'non-partito', dettaglio = '', id = ''): void {
    this.metti({ tipo: 'avviso', id: 'x-' + (id || Date.now().toString(36) + '-' + this.progressivo++), codice, dettaglio: tronca(dettaglio, 2_000) });
  }

  /** Un turno concluso: quanto è durato, in fondo a ciò che ha fatto. */
  fineTurno(durataMs: number, id = ''): void {
    if (durataMs > 0) this.metti({ tipo: 'turno', id: 't-' + (id || Date.now().toString(36) + '-' + this.progressivo++), durataMs: Math.round(durataMs) });
  }
  /** Il registro non dice quanto è durato un turno: vale il tempo fra la richiesta e l'ultima cosa fatta da Claude. */
  private chiudiTurnoLetto(): void {
    const { da, a } = this.turnoLetto;
    this.turnoLetto = { da: 0, a: 0 };
    if (da && a > da) this.fineTurno(a - da, String(da));
  }

  /** Ciò che Claude Code risponde di suo a un comando. */
  private rispostaComando(t: string, id: string): void {
    if (t.trim()) this.metti({ tipo: 'comando', id: 'c-' + (id || String(this.progressivo++)), testo: tronca(t.trim(), MAX_TESTO) });
  }

  /** Una riga dell'uscita di Claude Code o del suo registro, già letta come JSON. daRegistro: le richieste dell'utente vengono da lì. */
  riga(m: Oggetto, daRegistro = false): void {
    const genitore = testo(m['parent_tool_use_id']);
    if (genitore && !this.padre) { this.figlioDi(genitore).riga({ ...m, parent_tool_use_id: null }, daRegistro); return; }
    // Nel registro di una conversazione le righe laterali sono di altri; in quello di un subagent sono le sue.
    if (m['isSidechain'] === true && !this.padre) return;
    if (daRegistro && !this.padre && this.turnoLetto.da && (m['type'] === 'assistant' || (m['type'] === 'user' && m['toolUseResult'] !== undefined))) this.turnoLetto.a = Date.parse(testo(m['timestamp'])) || this.turnoLetto.a;
    switch (m['type']) {
      case 'stream_event': return this.pezzo(m);
      case 'assistant': return this.assistente(m);
      case 'user': return this.utenteDaRiga(m, daRegistro);
      case 'system': if (!this.padre) this.sistema(m); return;
      default: return;
    }
  }

  /** Come si chiama l'agente con questo id: la descrizione del subagent, o l'etichetta dell'agente di un workflow. Vuoto se non si conosce. */
  nomeAgente(idAgente: string): string {
    for (const t of [this, ...this.figli.values()]) for (const v of t.voci) {
      if (v.tipo !== 'strumento' || !v.attivita) continue;
      if (v.attivita.tipo === 'agente' && v.attivita.rif === idAgente) return v.attivita.descrizione || v.attivita.nome;
      const g = v.attivita.agenti.find((x) => x.id === idAgente);
      if (g) return g.etichetta;
    }
    return '';
  }

  /** Riletta dal registro, una conversazione non ha più nessuno al lavoro: ciò che era rimasto a metà è stato fermato. */
  chiudiAperti(): void {
    this.chiudiTurnoLetto();
    for (const v of [...this.voci]) {
      if (v.tipo !== 'strumento') continue;
      const attivita = v.attivita?.stato === 'in-corso' ? chiusa({ ...v.attivita, stato: 'fermato' }) : v.attivita;
      // Un comando in background muore col processo di Claude Code che l'ha lanciato.
      const sfondo = v.sfondo?.stato === 'in-corso' ? { ...v.sfondo, stato: 'fermato' as const } : v.sfondo;
      if (v.stato === 'in-corso' || attivita !== v.attivita || sfondo !== v.sfondo) this.metti({ ...v, stato: v.stato === 'in-corso' ? 'fermato' : v.stato, ...(attivita ? { attivita } : {}), ...(sfondo ? { sfondo } : {}) });
    }
  }

  private pezzo(m: Oggetto): void {
    const e = oggetto(m['event']);
    if (e['type'] === 'message_start') { this.ultimoMessaggio = testo(oggetto(e['message'])['id']); return; }
    const msg = testo(m['api_message_id']) || this.ultimoMessaggio;
    const chiave = msg + ':' + String(e['index']);
    if (e['type'] === 'content_block_start' && oggetto(e['content_block'])['type'] === 'text') {
      const id = 'a-' + chiave;
      this.flussi.set(chiave, id);
      this.metti({ tipo: 'assistente', id, testo: testo(oggetto(e['content_block'])['text']), inCorso: true });
    } else if (e['type'] === 'content_block_delta' && oggetto(e['delta'])['type'] === 'text_delta') {
      const id = this.flussi.get(chiave);
      const v = id ? this.trova(id) : undefined;
      if (v?.tipo === 'assistente') this.metti({ ...v, testo: tronca(v.testo + testo(oggetto(e['delta'])['text']), MAX_TESTO) });
    } else if (e['type'] === 'content_block_stop') {
      const id = this.flussi.get(chiave);
      const v = id ? this.trova(id) : undefined;
      if (v?.tipo === 'assistente' && v.inCorso) this.metti({ ...v, inCorso: false });
    }
  }

  private assistente(m: Oggetto): void {
    const msg = oggetto(m['message']);
    const idMsg = testo(msg['id']);
    const blocchi = Array.isArray(msg['content']) ? msg['content'] : [];
    // Ciò che Claude Code risponde senza chiamare un modello (l'uscita di un comando, un suo avviso) non è parola di Claude.
    if (msg['model'] === DI_CLAUDE_CODE) {
      this.rispostaComando(blocchi.map(oggetto).map((b) => (b['type'] === 'text' ? testo(b['text']) : '')).filter(Boolean).join('\n'), testo(m['uuid']) || idMsg);
      return;
    }
    for (const b of blocchi.map(oggetto)) {
      if (b['type'] === 'text') {
        const t = testo(b['text']);
        if (!t.trim()) continue;
        // Il testo arrivato a pezzi: il messaggio completo lo conferma (e vale lui).
        const chiave = [...this.flussi.keys()].find((k) => k.startsWith(idMsg + ':') && !this.confermate.has(k));
        if (idMsg && chiave) {
          this.confermate.add(chiave);
          this.metti({ tipo: 'assistente', id: this.flussi.get(chiave)!, testo: tronca(t, MAX_TESTO), inCorso: false });
        } else {
          this.metti({ tipo: 'assistente', id: 'a-' + (testo(m['uuid']) || idMsg + ':' + this.progressivo++), testo: tronca(t, MAX_TESTO), inCorso: false });
        }
      } else if (b['type'] === 'tool_use') {
        const id = testo(b['id']);
        if (!id) continue;
        const nome = testo(b['name']);
        const input = oggetto(b['input']);
        if (nome === 'AskUserQuestion') this.domande.set(id, domandeDa(input));
        else if (nome === 'ExitPlanMode' && testo(input['plan']).trim()) this.piani.set(id, tronca(testo(input['plan']), MAX_TESTO));
        const prima = this.trova(id);
        const gia = prima?.tipo === 'strumento' ? prima : undefined;
        const capo = this.radice ?? this;
        const annunciata = capo.inAttesa.get(id);
        capo.inAttesa.delete(id);
        const nuova = attivitaIniziale(nome, input);
        const attivita = gia?.attivita ?? (annunciata && nuova ? { ...annunciata, compito: nuova.compito, descrizione: annunciata.descrizione || nuova.descrizione, nome: annunciata.nome || nuova.nome } : annunciata ?? nuova);
        this.metti({ tipo: 'strumento', id, nome, sintesi: sintesiStrumento(nome, input), dettaglio: dettaglioStrumento(nome, input), stato: gia?.stato ?? 'in-corso', uscita: gia?.uscita ?? '', ...(attivita ? { attivita } : {}) });
      }
    }
  }

  /** Nel registro un comando con la barra resta come riga di servizio: ciò che ha risposto, o il comando stesso se Claude Code non l'ha eseguito. */
  private comandoDaRegistro(m: Oggetto): void {
    const c = testo(m['content']);
    const uscita = campoXml(c, 'local-command-stdout') ?? campoXml(c, 'local-command-stderr');
    if (uscita !== undefined) this.rispostaComando(uscita, testo(m['uuid']));
    else if (c.startsWith('/')) this.metti({ tipo: 'utente', id: 'u-' + (testo(m['uuid']) || String(this.progressivo++)), testo: tronca(c, MAX_TESTO) });
  }

  /** La conversazione riassunta per fare spazio: da quanti a quanti token (i nomi cambiano fra il flusso e il registro). */
  private compattata(m: Oggetto): void {
    const d = oggetto(m['compact_metadata'] ?? m['compactMetadata']);
    const prima = numero(d['pre_tokens'] ?? d['preTokens']);
    const dopo = numero(d['post_tokens'] ?? d['postTokens']);
    const k = (n: number) => (n >= 1000 ? Math.round(n / 1000) + 'k' : String(n));
    this.avviso('compattata', prima === undefined ? '' : dopo === undefined ? k(prima) : k(prima) + ' → ' + k(dopo), testo(m['uuid']));
  }

  /** Lo stato di un comando di shell in background, sullo strumento che l'ha lanciato. */
  private sfondo(idStrumento: string, idLavoro: string, stato: StatoSfondoChat): void {
    for (const t of [this, ...this.figli.values()]) {
      const v = t.trova(idStrumento);
      if (v?.tipo !== 'strumento') continue;
      // Un comando già concluso non torna al lavoro (le notizie possono arrivare in disordine).
      if (v.sfondo?.stato !== stato && !(v.sfondo && v.sfondo.stato !== 'in-corso')) t.metti({ ...v, sfondo: { id: v.sfondo?.id || idLavoro, stato } });
      return;
    }
  }

  /**
   * Ciò che Claude Code racconta a parte. I lavori (task_started, task_progress, task_updated, task_notification): un subagent o un
   * workflow si legano allo strumento che li ha lanciati; di un comando di shell si segue se continua in background e com'è finito.
   */
  private sistema(m: Oggetto): void {
    const sotto = testo(m['subtype']);
    if (sotto === 'local_command') { this.comandoDaRegistro(m); return; }
    if (sotto === 'compact_boundary') { this.compattata(m); return; }
    const idCompito = testo(m['task_id']);
    if (!sotto.startsWith('task_') || !idCompito) return;
    if (sotto === 'task_started') {
      const idStrumento = testo(m['tool_use_id']);
      if (m['task_type'] === 'local_bash' && idStrumento) {
        this.compiti.set(idCompito, idStrumento);
        this.comandi.add(idCompito);
        if (m['is_backgrounded'] === true) this.sfondo(idStrumento, idCompito, 'in-corso');
        return;
      }
      const tipo = m['task_type'] === 'local_agent' ? 'agente' : m['task_type'] === 'local_workflow' ? 'workflow' : undefined;
      if (!tipo || !idStrumento) return;
      this.compiti.set(idCompito, idStrumento);
      this.attivita(idStrumento, (a) => ({
        ...(a ?? ATTIVITA_VUOTA), tipo, stato: 'in-corso',
        inSfondo: tipo === 'workflow' || m['is_backgrounded'] === true,
        nome: unaRiga(tipo === 'agente' ? m['subagent_type'] : m['workflow_name'], 80) || a?.nome || '',
        descrizione: unaRiga(m['description']) || a?.descrizione || '',
        // Di un subagent l'id del lavoro è anche il nome del suo registro; di un workflow lo dice il risultato dello strumento.
        rif: tipo === 'agente' ? idCompito : a?.rif ?? '',
      }));
      return;
    }
    const idStrumento = this.compiti.get(idCompito);
    if (!idStrumento) return;
    if (this.comandi.has(idCompito)) {
      const patch = oggetto(m['patch']);
      // Un comando partito in primo piano può passare in background; uno in primo piano che finisce lo dice già il suo risultato.
      if (sotto === 'task_updated' && patch['is_backgrounded'] === true) this.sfondo(idStrumento, idCompito, 'in-corso');
      const stato = statoAttivita(sotto === 'task_updated' ? patch['status'] : sotto === 'task_notification' ? m['status'] : undefined);
      if (stato && this.strumento(idStrumento)?.sfondo) this.sfondo(idStrumento, idCompito, stato);
      return;
    }
    if (sotto === 'task_progress') {
      this.attivita(idStrumento, (a) => a && {
        ...conConsumi(a, oggetto(m['usage'])),
        ora: unaRiga(m['description'], 200) || a.ora,
        agenti: a.tipo === 'workflow' ? agentiDaAvanzamento(a.agenti, m['workflow_progress'], m['workflow_agent_tool_calls']) : a.agenti,
      });
    } else if (sotto === 'task_updated') {
      const stato = statoAttivita(oggetto(m['patch'])['status']);
      if (stato) this.attivita(idStrumento, (a) => a && chiusa({ ...a, stato }));
    } else if (sotto === 'task_notification') {
      const stato = statoAttivita(m['status']);
      this.attivita(idStrumento, (a) => a && chiusa({
        ...conConsumi(a, oggetto(m['usage'])),
        stato: stato ?? a.stato,
        relazione: (a.tipo === 'agente' && m['summary_is_report'] === true ? tronca(testo(m['summary']), MAX_USCITA) : '') || a.relazione,
        agenti: a.tipo === 'workflow' ? agentiDaAvanzamento(a.agenti, m['workflow_progress']) : a.agenti,
      }));
    }
  }

  /** Cambia il lavoro di uno strumento, ovunque sia (nella conversazione o dentro un subagent); se lo strumento non si è ancora visto, lo tiene da parte. */
  private attivita(idStrumento: string, cambio: (a: AttivitaChat | undefined) => AttivitaChat | undefined): void {
    for (const t of [this, ...this.figli.values()]) {
      const v = t.trova(idStrumento);
      if (v?.tipo !== 'strumento') continue;
      const nuova = cambio(v.attivita);
      if (nuova && nuova !== v.attivita) t.metti({ ...v, attivita: nuova });
      return;
    }
    const nuova = cambio(this.inAttesa.get(idStrumento));
    if (nuova) this.inAttesa.set(idStrumento, nuova);
  }

  /** Com'è finito uno strumento. Rifiutato o fermato dall'utente non è un errore dello strumento: resta il motivo, non il testo di servizio. */
  private esito(b: Oggetto): { stato: 'ok' | 'errore' | 'fermato'; uscita: string } {
    const t = testoRisultato(b['content']);
    if (b['is_error'] !== true) return { stato: 'ok', uscita: tronca(t, MAX_USCITA) };
    if (!t.startsWith(RIFIUTO_DI_CLAUDE_CODE)) return { stato: 'errore', uscita: tronca(t, MAX_USCITA) };
    const i = t.indexOf(DETTO_DALL_UTENTE);
    return { stato: 'fermato', uscita: i >= 0 ? tronca(t.slice(i + DETTO_DALL_UTENTE.length).trim(), MAX_USCITA) : '' };
  }

  /**
   * Lo strumento col suo risultato. Di un subagent resta ciò che ha riportato, e di un workflow solo che è partito: il testo che
   * Claude Code ci mette intorno è per Claude, non per chi guarda. I dati veri stanno accanto al risultato (tool_use_result nel
   * flusso, toolUseResult nel registro).
   */
  private concluso(v: Strumento, b: Oggetto, m: Oggetto): VoceChat {
    const esito = this.esito(b);
    const dato = oggetto(m['tool_use_result'] ?? m['toolUseResult']);
    // Lasciato in background: il risultato dice solo dov'è finita l'uscita (per Claude); com'è andata arriva dopo.
    const idSfondo = unaRiga(dato['backgroundTaskId'], 80);
    if (idSfondo && esito.stato === 'ok') {
      (this.radice ?? this).compiti.set(idSfondo, v.id);
      return { ...v, ...esito, uscita: '', sfondo: v.sfondo ?? { id: idSfondo, stato: 'in-corso' } };
    }
    if (!v.attivita) return { ...v, ...esito, dettaglio: esito.stato === 'ok' ? dettaglioDopo(v.dettaglio, dato) : v.dettaglio };
    const base = v.attivita;
    if (esito.stato !== 'ok') return { ...v, ...esito, attivita: chiusa({ ...base, stato: esito.stato === 'fermato' ? 'fermato' : 'fallito' }) };
    if (base.tipo === 'workflow') return { ...v, ...esito, uscita: '', attivita: { ...base, rif: unaRiga(dato['runId'], 80) || base.rif, nome: base.nome || unaRiga(dato['workflowName'], 80), descrizione: base.descrizione || unaRiga(dato['summary']) } };
    // Lanciato in background: il risultato dice solo che è partito; com'è andata arriva dopo.
    if (dato['status'] === 'async_launched' || dato['isAsync'] === true) return { ...v, ...esito, uscita: '', attivita: { ...base, inSfondo: true, rif: unaRiga(dato['agentId'], 80) || base.rif } };
    const relazione = tronca(testoRisultato(dato['content']), MAX_USCITA);
    return { ...v, ...esito, uscita: relazione || esito.uscita, attivita: chiusa({
      ...base, stato: 'finito',
      nome: base.nome || unaRiga(dato['agentType'], 80),
      rif: unaRiga(dato['agentId'], 80) || base.rif,
      strumenti: numero(dato['totalToolUseCount']) ?? base.strumenti,
      token: numero(dato['totalTokens']) ?? base.token,
      durataMs: numero(dato['totalDurationMs']) ?? base.durataMs,
      relazione: relazione || base.relazione,
    }) };
  }

  private utenteDaRiga(m: Oggetto, daRegistro: boolean): void {
    if (m['isMeta'] === true || m['isCompactSummary'] === true) return;
    const c = oggetto(m['message'])['content'];
    if (typeof c === 'string') { this.testoUtente(c, m, daRegistro); return; }
    if (!Array.isArray(c)) return;
    // Un messaggio è una voce sola: il testo (anche in più blocchi) con le immagini allegate.
    const testi: string[] = [];
    const immagini: string[] = [];
    for (const b of c.map(oggetto)) {
      if (b['type'] === 'tool_result') {
        const v = this.trova(testo(b['tool_use_id']));
        if (v?.tipo === 'strumento') { this.metti(this.concluso(v, b, m)); this.richiestaRisolta(v.id, b, m); }
      } else if (b['type'] === 'text') testi.push(testo(b['text']));
      else if (b['type'] === 'image' && daRegistro && immagini.length < MAX_IMMAGINI) {
        const s = oggetto(b['source']);
        immagini.push(s['type'] === 'base64' ? this.miniatura(testo(s['media_type']), testo(s['data'])) : '');
      }
    }
    if (immagini.length) this.messaggioUtente(testi.join('\n'), m, immagini);
    else for (const t of testi) this.testoUtente(t, m, daRegistro);
  }

  private messaggioUtente(t: string, m: Oggetto, immagini: readonly string[] = []): void {
    if (!this.padre) { this.chiudiTurnoLetto(); this.turnoLetto = { da: Date.parse(testo(m['timestamp'])) || 0, a: 0 }; }
    // Nel registro di un subagent il primo messaggio è il compito che ha ricevuto.
    this.metti({ tipo: 'utente', id: 'u-' + (testo(m['uuid']) || String(this.progressivo++)), testo: tronca(this.padre ? compitoPulito(t) : t, MAX_TESTO), ...(immagini.length ? { immagini } : {}) });
  }

  /**
   * Una domanda o un piano di cui arriva il risultato senza che la chat li abbia mostrati come richiesta: succede con lo storico,
   * dove restano solo lo strumento e il suo risultato. Si ricostruisce la voce già risolta, con ciò che l'utente aveva risposto.
   */
  private richiestaRisolta(idStrumento: string, b: Oggetto, m: Oggetto): void {
    if (this.voci.some((v) => (v.tipo === 'domanda' || v.tipo === 'piano') && v.idStrumento === idStrumento)) return;
    const rifiutata = b['is_error'] === true;
    const domande = this.domande.get(idStrumento);
    if (domande?.length) {
      // Il registro tiene le risposte a parte; in mancanza si leggono dal testo del risultato («domanda»=«risposta»).
      const date = oggetto(oggetto(m['toolUseResult'] ?? m['tool_use_result'])['answers']);
      const scritto = testoRisultato(b['content']);
      const risposte: Record<string, string> = {};
      for (const d of domande) {
        const segno = '"' + d.domanda + '"="';
        const i = scritto.indexOf(segno);
        const r = testo(date[d.domanda]) || (i >= 0 ? scritto.slice(i + segno.length).split('"')[0] ?? '' : '');
        if (r) risposte[d.domanda] = tronca(r, 2_000);
      }
      this.metti({ tipo: 'domanda', id: 'd-' + idStrumento, idStrumento, domande, stato: rifiutata ? 'annullato' : 'risposta', risposte });
      return;
    }
    const piano = this.piani.get(idStrumento);
    if (piano) this.metti({ tipo: 'piano', id: 'p-' + idStrumento, idStrumento, testo: piano, stato: rifiutata ? 'respinto' : 'approvato' });
  }

  /** Nel registro la fine di un lavoro in background resta come messaggio di servizio: da lì si sa com'è andata. */
  private notificaDaRegistro(t: string): void {
    const campo = (nome: string) => campoXml(t, nome)?.trim() ?? '';
    const stato = statoAttivita(campo('status'));
    // Un comando di shell in background: resta com'è finito.
    const strumento = stato ? this.strumento(campo('tool-use-id')) : undefined;
    if (stato && strumento?.sfondo) { this.sfondo(strumento.id, strumento.sfondo.id, stato); return; }
    // I consumi stanno in fondo (<usage>), dopo ciò che l'agente ha riportato.
    const conto = (nome: string) => { const n = Number(campo(nome)); return Number.isFinite(n) && n > 0 ? n : undefined; };
    if (stato) this.attivita(campo('tool-use-id'), (a) => a && chiusa({
      ...a, stato,
      strumenti: conto('tool_uses') ?? a.strumenti,
      token: conto('subagent_tokens') ?? conto('total_tokens') ?? a.token,
      durataMs: conto('duration_ms') ?? a.durataMs,
      relazione: a.relazione || (a.tipo === 'agente' ? tronca(campo('result'), MAX_USCITA) : ''),
    }));
  }

  private testoUtente(t: string, m: Oggetto, daRegistro: boolean): void {
    if (t.startsWith('[Request interrupted by user')) { this.avviso('interrotto'); return; }
    if (t.startsWith('<task-notification>')) { if (daRegistro && !this.padre) this.notificaDaRegistro(t); return; }
    // Ciò che un comando ha risposto senza passare da un messaggio di Claude Code (la conversazione compattata, il modello cambiato).
    const uscita = t.startsWith('<local-command-stdout>') ? campoXml(t, 'local-command-stdout') : undefined;
    if (uscita !== undefined) { if (!this.padre) this.rispostaComando(uscita, testo(m['uuid'])); return; }
    if (!daRegistro) return;
    // Un comando con la barra, come l'ha scritto l'utente.
    const comando = t.trimStart().startsWith('<command-') ? campoXml(t, 'command-name')?.trim() : undefined;
    // /clear è la prima riga del registro della conversazione nuova: a schermo quella conversazione comincia vuota, e così si rilegge.
    if (comando === '/clear') return;
    if (comando?.startsWith('/')) { this.messaggioUtente((comando + ' ' + (campoXml(t, 'command-args') ?? '').trim()).trim(), m); return; }
    // Messaggi di servizio (promemoria di sistema): non li ha scritti l'utente.
    if (!t.trim() || t.trimStart().startsWith('<')) return;
    this.messaggioUtente(t, m);
  }
}
