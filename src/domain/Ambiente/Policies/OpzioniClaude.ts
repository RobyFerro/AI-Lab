/**
 * Le opzioni di Claude Code governate da variabili d'ambiente, su tre livelli che si sovrascrivono:
 * AI Lab → progetto → sessione. Ogni livello, per ogni variabile, può non dire nulla (eredita), dare un valore,
 * o toglierla (null): toglierla serve per le variabili «di presenza», che si accendono con qualunque valore, anche 0.
 * Fonte del catalogo: https://code.claude.com/docs/en/env-vars (verificato il 17/12/2026).
 */

import { testoCodificato, type TestoCodificato } from '../../Shared/TestoCodificato';

export type TipoOpzione = 'interruttore' | 'numero' | 'scelta' | 'testo';

/**
 * Etichetta e descrizione sono il testo italiano di riferimento: la presentation le traduce cercando il nome della variabile.
 */
export interface OpzioneClaude {
  readonly nome: string;
  readonly gruppo: GruppoOpzione;
  readonly etichetta: string;
  readonly descrizione: string;
  readonly tipo: TipoOpzione;
  /** Per gli interruttori: il valore che accende e quello che spegne (null: la variabile si toglie). */
  readonly acceso?: string;
  readonly spento?: string | null;
  readonly valori?: readonly string[];
  readonly minimo?: number;
  readonly massimo?: number;
  /** Il comportamento di Claude Code quando nessuno la imposta, come lo dice la documentazione (le parole si traducono, i numeri no). */
  readonly predefinito?: string;
}

/** Valori di un livello: assente = eredita, stringa = imposta, null = togli. */
export type ValoriAmbiente = Readonly<Record<string, string | null>>;

const si = (nome: string, gruppo: GruppoOpzione, etichetta: string, descrizione: string, extra: Partial<OpzioneClaude> = {}): OpzioneClaude =>
  ({ nome, gruppo, etichetta, descrizione, tipo: 'interruttore', acceso: '1', spento: '0', ...extra });
const num = (nome: string, gruppo: GruppoOpzione, etichetta: string, descrizione: string, extra: Partial<OpzioneClaude> = {}): OpzioneClaude =>
  ({ nome, gruppo, etichetta, descrizione, tipo: 'numero', minimo: 0, ...extra });
const EFFORT = ['low', 'medium', 'high', 'xhigh', 'max'] as const;

/** I gruppi delle impostazioni, in ordine: identificatori stabili, i nomi li dà la presentation. */
export const GRUPPI = ['sperimentali', 'modello', 'contesto', 'subagent', 'strumenti', 'spegnere', 'rete'] as const;
export type GruppoOpzione = (typeof GRUPPI)[number];

export const CATALOGO: readonly OpzioneClaude[] = [
  si('CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS', 'sperimentali', 'Agent teams', 'Squadre di agenti che lavorano insieme.', { predefinito: 'spento' }),
  si('CLAUDE_CODE_EXPERIMENTAL_CODE_MODE', 'sperimentali', 'Code Mode', 'Le sessioni partono in Code Mode.'),
  si('CLAUDE_CODE_NO_FLICKER', 'sperimentali', 'Rendering a schermo intero', 'Interfaccia a schermo intero nel terminale (anteprima di ricerca).'),
  si('CLAUDE_CODE_ENABLE_PROMPT_SUGGESTION', 'sperimentali', 'Suggerimenti di prompt', 'Propone il prossimo messaggio da scrivere.', { acceso: 'true', spento: 'false' }),
  si('CLAUDE_CODE_FORK_SUBAGENT', 'sperimentali', 'Subagent in modalità fork', 'I subagent partono dalla conversazione corrente.', { predefinito: 'acceso' }),

  { nome: 'CLAUDE_CODE_EFFORT_LEVEL', gruppo: 'modello', etichetta: 'Effort', descrizione: 'Quanto ragiona il modello; «auto» lascia decidere a Claude Code.', tipo: 'scelta', valori: [...EFFORT, 'auto'] },
  { nome: 'CLAUDE_CODE_SUBAGENT_MODEL', gruppo: 'modello', etichetta: 'Modello dei subagent', descrizione: 'Alias (opus, sonnet, haiku…), nome del modello, o «inherit» per quello della sessione.', tipo: 'testo' },
  { nome: 'CLAUDE_CODE_SUBAGENT_EFFORT', gruppo: 'modello', etichetta: 'Effort dei subagent', descrizione: 'Effort predefinito di subagent e agenti dei workflow.', tipo: 'scelta', valori: EFFORT },
  num('MAX_THINKING_TOKENS', 'modello', 'Budget di ragionamento', 'Token di ragionamento; 0 lo spegne.'),
  num('CLAUDE_CODE_MAX_OUTPUT_TOKENS', 'modello', 'Token di uscita per risposta', 'Tetto per richiesta, limitato a quello del modello.', { minimo: 1, predefinito: 'quello del modello' }),
  si('CLAUDE_CODE_DISABLE_THINKING', 'modello', 'Spegni il ragionamento', 'Non chiede ragionamento al modello.'),
  si('CLAUDE_CODE_DISABLE_1M_CONTEXT', 'modello', 'Niente contesto da 1M', 'Non usa la finestra di contesto da un milione di token.'),
  si('CLAUDE_CODE_DISABLE_FAST_MODE', 'modello', 'Niente fast mode', 'Toglie la modalità veloce.'),

  si('DISABLE_AUTO_COMPACT', 'contesto', 'Niente compattazione automatica', 'La conversazione non si compatta da sola.'),
  num('CLAUDE_AUTOCOMPACT_PCT_OVERRIDE', 'contesto', 'Soglia di compattazione (%)', 'Percentuale della finestra a cui scatta la compattazione.', { minimo: 1, massimo: 100 }),
  num('CLAUDE_CODE_AUTO_COMPACT_WINDOW', 'contesto', 'Finestra di compattazione', 'Token della finestra usata per la compattazione automatica.', { minimo: 100000 }),

  num('CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS', 'subagent', 'Subagent in parallelo', 'Quanti subagent lavorano insieme nella sessione.', { minimo: 1, predefinito: 'almeno 20' }),
  num('CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH', 'subagent', 'Livelli di subagent', 'Quanti livelli di subagent dentro subagent; 1 vieta l\'annidamento.', { minimo: 1, predefinito: '3' }),
  num('CLAUDE_CODE_WORKFLOW_MAX_CONCURRENT_AGENTS', 'subagent', 'Agenti in parallelo nei workflow', 'Quanti agenti di un workflow lavorano insieme.', { minimo: 1, massimo: 256, predefinito: '16' }),
  si('CLAUDE_CODE_DISABLE_WORKFLOWS', 'subagent', 'Niente workflow', 'Toglie i workflow.'),
  si('CLAUDE_CODE_DISABLE_EXPLORE_PLAN_AGENTS', 'subagent', 'Niente agenti Explore e Plan', 'Toglie i subagent integrati Explore e Plan.'),
  si('CLAUDE_CODE_DISABLE_AGENT_VIEW', 'subagent', 'Niente agenti in background', 'Toglie gli agenti in background e la loro vista.'),

  num('BASH_DEFAULT_TIMEOUT_MS', 'strumenti', 'Tempo massimo di un comando (ms)', 'Per i comandi Bash e PowerShell quando il modello non ne indica uno.', { minimo: 1, predefinito: '120000' }),
  num('BASH_MAX_TIMEOUT_MS', 'strumenti', 'Tempo massimo concedibile (ms)', 'Il tempo più lungo che il modello può chiedere per un comando.', { minimo: 1, predefinito: '600000' }),
  num('BASH_MAX_OUTPUT_LENGTH', 'strumenti', 'Uscita dei comandi riletta (caratteri)', 'Quanta uscita di un comando torna al modello.', { minimo: 1, massimo: 150000, predefinito: '30000' }),
  num('MCP_TIMEOUT', 'strumenti', 'Avvio dei server MCP (ms)', 'Quanto aspettare che un server MCP parta.', { minimo: 1, predefinito: '30000' }),
  num('MCP_TOOL_TIMEOUT', 'strumenti', 'Esecuzione di uno strumento MCP (ms)', 'Quanto può durare uno strumento MCP.', { minimo: 1, predefinito: '100000000' }),
  num('MAX_MCP_OUTPUT_TOKENS', 'strumenti', 'Risposta di uno strumento MCP (token)', 'Token massimi di una risposta MCP.', { minimo: 1, predefinito: '25000' }),
  { nome: 'ENABLE_TOOL_SEARCH', gruppo: 'strumenti', etichetta: 'Ricerca degli strumenti MCP', descrizione: 'true, false, auto o auto:N (soglia in percentuale del contesto).', tipo: 'testo' },
  si('CLAUDE_CODE_USE_POWERSHELL_TOOL', 'strumenti', 'Strumento PowerShell', 'Accende o spegne lo strumento PowerShell.'),
  si('CLAUDE_CODE_ARTIFACT', 'strumenti', 'Artefatti', 'Claude può pubblicare pagine su claude.ai (serve l\'accesso con un account claude.ai).', { predefinito: 'acceso' }),

  si('CLAUDE_CODE_DISABLE_AUTO_MEMORY', 'spegnere', 'Niente memoria automatica', 'Claude non salva e non rilegge la memoria automatica.'),
  si('CLAUDE_CODE_DISABLE_CLAUDE_MDS', 'spegnere', 'Ignora i CLAUDE.md', 'Non carica nessun CLAUDE.md.'),
  si('CLAUDE_CODE_DISABLE_FILE_CHECKPOINTING', 'spegnere', 'Niente checkpoint dei file', 'Toglie i checkpoint e /rewind del codice.'),
  si('CLAUDE_CODE_DISABLE_BACKGROUND_TASKS', 'spegnere', 'Niente comandi in background', 'I comandi non passano in background.'),
  si('CLAUDE_CODE_DISABLE_CRON', 'spegnere', 'Niente attività pianificate', 'Toglie le attività pianificate e /loop.'),
  si('DISABLE_AUTOUPDATER', 'spegnere', 'Niente aggiornamento automatico', 'Claude Code non si aggiorna da solo.'),
  si('CLAUDE_CODE_DISABLE_TERMINAL_TITLE', 'spegnere', 'Niente titolo del terminale', 'Claude Code non cambia il titolo del terminale.'),
  si('CLAUDE_CODE_DISABLE_FEEDBACK_SURVEY', 'spegnere', 'Niente sondaggi', 'Toglie i sondaggi sulla qualità.'),
  si('DISABLE_TELEMETRY', 'spegnere', 'Niente telemetria', 'Spegne la telemetria (vale anche il valore 0: per riaccenderla si toglie).', { spento: null }),
  si('CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC', 'spegnere', 'Niente traffico non essenziale', 'Spegne il traffico non essenziale (vale anche 0: per riaccenderlo si toglie).', { spento: null }),

  num('API_TIMEOUT_MS', 'rete', 'Attesa di una risposta (ms)', 'Per ogni tentativo; 0 toglie il limite.', { predefinito: '600000' }),
  num('CLAUDE_CODE_MAX_RETRIES', 'rete', 'Tentativi sulle richieste fallite', 'Quante volte ritenta una richiesta all\'API.', { predefinito: '10' }),
];

const PER_NOME = new Map(CATALOGO.map((o) => [o.nome, o]));
export const opzione = (nome: string): OpzioneClaude | undefined => PER_NOME.get(nome);

/** Variabili che AI Lab non lascia impostare, con il perché. */
export function motivoVietata(nome: string): TestoCodificato | undefined {
  const n = nome.toUpperCase();
  if (n.startsWith('ADE_')) return testoCodificato('riservata', 'è riservata ad AI Lab, che la usa per sapere cosa fa la sessione.');
  if (['CLAUDE_CONFIG_DIR', 'CLAUDE_CODE_PROJECT_DIR_NAME', 'CLAUDE_CODE_SKIP_PROMPT_HISTORY'].includes(n)) return testoCodificato('registro', 'sposta o spegne il registro delle conversazioni: report e ripresa delle sessioni smetterebbero di funzionare.');
  if (['CLAUDE_CODE_SIMPLE', 'CLAUDE_CODE_SAFE_MODE'].includes(n)) return testoCodificato('hook', 'Claude Code salterebbe gli hook con cui AI Lab segue lo stato della sessione.');
  if (/(^|_)(KEY|TOKEN|SECRET|PASSWORD|PASSPHRASE)(_|$)/.test(n) || /API_KEY|AUTH_TOKEN|CUSTOM_HEADERS|CREDENTIAL/.test(n))
    return testoCodificato('credenziale', 'sembra una credenziale: AI Lab la salverebbe in chiaro nel suo database. Tienila nelle variabili di Windows o nel portachiavi.');
  return undefined;
}

export type EsitoAmbiente = { readonly ok: true; readonly valori: ValoriAmbiente } | { readonly ok: false; readonly nome: string; readonly motivo: TestoCodificato };

export const MASSIMO_VARIABILI = 100;

/** Controlla e ripulisce i valori di un livello: nomi in maiuscolo, una riga per valore, limiti del catalogo. */
export function normalizzaAmbiente(ingresso: unknown): EsitoAmbiente {
  if (!ingresso || typeof ingresso !== 'object' || Array.isArray(ingresso)) return { ok: false, nome: '', motivo: testoCodificato('nonElenco', 'i valori non sono un elenco di variabili.') };
  const voci = Object.entries(ingresso as Record<string, unknown>);
  if (voci.length > MASSIMO_VARIABILI) return { ok: false, nome: '', motivo: testoCodificato('troppe', `al massimo ${MASSIMO_VARIABILI} variabili per livello.`, { massimo: MASSIMO_VARIABILI }) };
  const out: Record<string, string | null> = {};
  for (const [grezzo, v] of voci) {
    const nome = grezzo.trim().toUpperCase();
    if (!/^[A-Z_][A-Z0-9_]{0,99}$/.test(nome)) return { ok: false, nome: grezzo, motivo: testoCodificato('nome', 'il nome può avere solo lettere, cifre e _ e non comincia con una cifra.') };
    const vietata = motivoVietata(nome);
    if (vietata) return { ok: false, nome, motivo: vietata };
    if (nome in out) return { ok: false, nome, motivo: testoCodificato('doppia', 'compare due volte.') };
    if (v === null) { out[nome] = null; continue; }
    if (typeof v !== 'string') return { ok: false, nome, motivo: testoCodificato('nonTesto', 'il valore deve essere un testo.') };
    const valore = v.trim();
    if (valore.length > 1000 || /[\r\n\0]/.test(valore)) return { ok: false, nome, motivo: testoCodificato('riga', 'il valore deve stare su una riga, al massimo 1000 caratteri.') };
    const o = opzione(nome);
    if (o?.tipo === 'numero') {
      if (!/^\d+$/.test(valore)) return { ok: false, nome, motivo: testoCodificato('intero', 'serve un numero intero.') };
      const n = Number(valore);
      if (o.minimo !== undefined && n < o.minimo) return { ok: false, nome, motivo: testoCodificato('minimo', `il minimo è ${o.minimo}.`, { minimo: o.minimo }) };
      if (o.massimo !== undefined && n > o.massimo) return { ok: false, nome, motivo: testoCodificato('massimo', `il massimo è ${o.massimo}.`, { massimo: o.massimo }) };
    }
    if (o?.tipo === 'scelta' && !o.valori!.includes(valore)) return { ok: false, nome, motivo: testoCodificato('scelta', `i valori ammessi sono ${o.valori!.join(', ')}.`, { valori: o.valori!.join(', ') }) };
    if (o?.tipo === 'interruttore' && valore !== o.acceso && valore !== o.spento) return { ok: false, nome, motivo: o.spento == null
      ? testoCodificato('interruttoreSolo', `i valori ammessi sono ${o.acceso}.`, { acceso: o.acceso! })
      : testoCodificato('interruttore', `i valori ammessi sono ${o.acceso} e ${o.spento}.`, { acceso: o.acceso!, spento: o.spento }) };
    out[nome] = valore;
  }
  return { ok: true, valori: out };
}

/** I livelli dal più generale al più particolare: ognuno sovrascrive quelli prima. */
export function componiAmbiente(...livelli: readonly (ValoriAmbiente | undefined)[]): ValoriAmbiente {
  const out: Record<string, string | null> = {};
  for (const l of livelli) if (l) for (const [k, v] of Object.entries(l)) out[k] = v;
  return out;
}

/**
 * L'ambiente del processo con i valori risolti applicati. Su Windows i nomi delle variabili non distinguono
 * maiuscole e minuscole: una variabile tolta o sostituita sparisce in qualunque forma sia scritta.
 */
export function applicaAmbiente(base: Readonly<Record<string, string | undefined>>, risolti: ValoriAmbiente): Record<string, string> {
  const out: Record<string, string> = {};
  const toccate = new Set(Object.keys(risolti).map((k) => k.toUpperCase()));
  for (const [k, v] of Object.entries(base)) if (v !== undefined && !toccate.has(k.toUpperCase())) out[k] = v;
  for (const [k, v] of Object.entries(risolti)) if (v !== null) out[k] = v;
  return out;
}

/**
 * L'ambiente di una sessione in chat. La chat avvia Claude Code con -p, dove gli artefatti sono spenti finché non lo si chiede
 * (nel terminale sono accesi): AI Lab lo chiede, a meno che un livello o il sistema dica già qualcosa.
 */
export function ambientePerChat<T extends Readonly<Record<string, string | undefined>>>(ambiente: T, risolti: ValoriAmbiente): T {
  const detto = [...Object.keys(ambiente), ...Object.keys(risolti)].some((k) => k.toUpperCase() === 'CLAUDE_CODE_ARTIFACT');
  return detto ? ambiente : { ...ambiente, CLAUDE_CODE_ARTIFACT: '1' };
}

/** I gruppi di opzioni che cambiano come lavora il modello della sessione: un processo di servizio non li eredita. */
const GRUPPI_DEL_MODELLO: ReadonlySet<GruppoOpzione> = new Set<GruppoOpzione>(['sperimentali', 'modello', 'contesto', 'subagent', 'strumenti']);

/**
 * L'ambiente di un Claude Code di servizio (il pilota del browser): quello della sessione per account, rete e funzioni spente,
 * senza le opzioni che cambiano modello, ragionamento, contesto e strumenti, da qualunque livello vengano (anche dal sistema).
 */
export function ambienteDiServizio(base: Readonly<Record<string, string | undefined>>, risolti: ValoriAmbiente): Record<string, string> {
  const fuori = new Set(CATALOGO.filter((o) => GRUPPI_DEL_MODELLO.has(o.gruppo)).map((o) => o.nome.toUpperCase()));
  return Object.fromEntries(Object.entries(applicaAmbiente(base, risolti)).filter(([k]) => !fuori.has(k.toUpperCase())));
}

/**
 * Lo stesso, per il blocco env del file --settings che AI Lab passa a Claude Code: prevale su ~/.claude/settings.json.
 * Una variabile tolta diventa vuota, che per Claude Code equivale a non impostata.
 */
export const ambientePerImpostazioni = (risolti: ValoriAmbiente): Record<string, string> =>
  Object.fromEntries(Object.entries(risolti).map(([k, v]) => [k, v ?? '']));

/** Lettura tollerante dal database: un valore guasto vale come «nessuna impostazione». */
export function ambienteDaTesto(testo: string | null | undefined): ValoriAmbiente {
  if (!testo) return {};
  try { const e = normalizzaAmbiente(JSON.parse(testo)); return e.ok ? e.valori : {}; } catch { return {}; }
}
