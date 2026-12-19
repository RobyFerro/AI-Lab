import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { impronta } from './Impronta';
import { LIMITE_COMPITO_MS, NOME_MCP, PROMPT_PILOTA } from './McpBrowser';

/** Come si avvia il pilota di una sessione: lo stesso Claude Code della sessione, col server MCP del suo browser. */
export interface AvvioPilota {
  readonly programma: string;
  /** File --mcp-config col server del browser nel profilo 'pilota'. */
  readonly fileMcp: string;
  /** L'ambiente della sessione (account, rete), senza le opzioni che cambiano il modello. */
  readonly ambiente: Readonly<Record<string, string | undefined>>;
}

export interface EsitoPilota {
  /** Il resoconto del pilota. */
  readonly testo?: string;
  readonly errore?: string;
  /** Il compito non è arrivato in fondo: fermato da AI Lab, o fuori tempo. */
  readonly interrotto?: 'fermato' | 'tempo';
}

export interface ProcessoPilota { scrivi(riga: string): void; chiudi(): void }
/** fine: il processo è finito; codice è il suo codice d'uscita, null se non è nemmeno partito. */
export interface AscoltoPilota { riga(testo: string): void; fine(dettaglio: string, codice?: number | null): void }
export type LanciaPilota = (avvio: AvvioPilota, argomenti: readonly string[], cartella: string, ascolto: AscoltoPilota) => ProcessoPilota;

export interface LimitiPilota {
  /** Durata massima di un compito. */
  readonly compitoMs: number;
  /** Dopo quanto tempo senza compiti il processo si spegne. */
  readonly ozioMs: number;
  /** Token di contesto oltre i quali il compito seguente parte da un processo nuovo. */
  readonly contesto: number;
}
// Un pilota acceso occupa circa 190 MB (misurato): dopo dieci minuti senza obiettivi si spegne, e il prossimo ripaga l'avvio.
const LIMITI: LimitiPilota = { compitoMs: LIMITE_COMPITO_MS, ozioMs: 10 * 60_000, contesto: 120_000 };

/**
 * La riga di comando del pilota: Claude Code senza interfaccia, su Haiku, coi soli strumenti del browser di AI Lab.
 * Niente impostazioni dell'utente né del progetto (hook, plugin, altri server MCP: rallenterebbero ogni turno) e mai --settings:
 * con gli hook di AI Lab, la fine di un turno del pilota segnerebbe concluso il turno della sessione.
 */
export function argomentiPilota(fileMcp: string, filePrompt: string): string[] {
  return ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--model', 'haiku',
    '--tools', '', '--setting-sources', '', '--strict-mcp-config', '--mcp-config', fileMcp,
    '--disable-slash-commands', '--no-session-persistence', '--permission-mode', 'dontAsk', '--allowedTools', 'mcp__' + NOME_MCP,
    '--system-prompt-file', filePrompt];
}

const traVirgolette = (a: string) => (a === '' || /[\s"&|<>^()%!]/.test(a) ? '"' + a.replace(/"/g, '""') + '"' : a);

/** Avvia Claude Code come processo figlio e ne legge l'uscita riga per riga. */
export const lanciaClaude: LanciaPilota = (avvio, argomenti, cartella, ascolto) => {
  const env: Record<string, string | undefined> = { ...avvio.ambiente };
  // Se AI Lab è stato avviato da dentro un Claude Code, il pilota non deve credersi suo figlio.
  delete env.CLAUDECODE;
  delete env.CLAUDE_CODE_ENTRYPOINT;
  const opzioni = { cwd: cartella, env, windowsHide: true } as const;
  // Uno script .cmd (Claude Code installato con npm) si avvia solo da cmd.exe, con la riga già tra virgolette.
  const figlio = /\.(cmd|bat)$/i.test(avvio.programma)
    ? spawn(process.env.ComSpec ?? 'cmd.exe', ['/d', '/s', '/c', '"' + [avvio.programma, ...argomenti].map(traVirgolette).join(' ') + '"'], { ...opzioni, windowsVerbatimArguments: true })
    : spawn(avvio.programma, [...argomenti], opzioni);
  let finito = false;
  let errori = '';
  const fine = (d: string, codice: number | null) => { if (!finito) { finito = true; ascolto.fine(d, codice); } };
  let buf = '';
  figlio.stdout.setEncoding('utf8');
  figlio.stdout.on('data', (c: string) => {
    buf += c;
    let i: number;
    while ((i = buf.indexOf('\n')) >= 0) { const riga = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (riga) ascolto.riga(riga); }
  });
  figlio.stderr.setEncoding('utf8');
  figlio.stderr.on('data', (c: string) => { errori = (errori + c).slice(-600); });
  figlio.stdin.on('error', () => undefined);
  figlio.on('error', (e) => fine(e.message, null));
  figlio.on('close', (codice) => fine(errori.trim() || 'exit code ' + String(codice), codice));
  return {
    scrivi: (riga) => { if (!finito) figlio.stdin.write(riga + '\n'); },
    chiudi: () => {
      // Chiuso l'ingresso, Claude Code esce da solo; su Windows taskkill porta via anche i figli (il server MCP), e sopravvive alla chiusura di AI Lab.
      figlio.stdin.destroy();
      if (process.platform === 'win32' && figlio.pid) spawn('taskkill', ['/pid', String(figlio.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true, detached: true }).on('error', () => figlio.kill()).unref();
      else figlio.kill();
    },
  };
};

interface Compito { risolvi(e: EsitoPilota): void; orologio: ReturnType<typeof setTimeout> }
interface Pilota {
  avvio: AvvioPilota;
  processo?: ProcessoPilota;
  /** Cresce a ogni processo avviato o spento: le righe di un processo già spento si ignorano. */
  generazione: number;
  compito?: Compito;
  /** Token di contesto all'ultima risposta del modello. */
  contesto: number;
  ozio?: ReturnType<typeof setTimeout>;
}

/**
 * I piloti del browser: per ogni sessione Claude, un Claude Code su Haiku che riceve un obiettivo intero (browser_task),
 * lo esegue con gli strumenti del browser di quella sessione e risponde con un resoconto. Il processo parte al primo
 * obiettivo e resta acceso fra uno e l'altro (ripartire costa qualche secondo), finché la sessione vive e lo usa.
 */
export class PilotaBrowser {
  private readonly piloti = new Map<string, Pilota>();
  private readonly filePrompt: string;

  constructor(private readonly cartella: string, private readonly lancia: LanciaPilota = lanciaClaude, private readonly limiti: LimitiPilota = LIMITI) {
    mkdirSync(cartella, { recursive: true });
    this.filePrompt = join(cartella, `ailab-browser-pilota-${impronta(PROMPT_PILOTA)}.txt`);
    writeFileSync(this.filePrompt, PROMPT_PILOTA);
  }

  /** La sessione è partita: da ora il suo browser ha un pilota (che si accende solo al primo obiettivo). */
  registra(idSessione: string, avvio: AvvioPilota): void {
    this.dimentica(idSessione);
    this.piloti.set(idSessione, { avvio, generazione: 0, contesto: 0 });
  }

  /** La sessione è finita. */
  dimentica(idSessione: string): void {
    const p = this.piloti.get(idSessione);
    if (!p) return;
    this.piloti.delete(idSessione);
    this.concludi(p, { interrotto: 'fermato' }, true);
  }

  disponibile(idSessione: string): boolean { return this.piloti.has(idSessione); }

  /** Accende il processo prima che serva (al primo uso del browser nella sessione): il primo obiettivo non paga l'avvio. */
  scalda(idSessione: string): void {
    const p = this.piloti.get(idSessione);
    if (!p || p.processo || p.compito) return;
    try { this.accendi(p); this.armaOzio(p); } catch { /* si riprova al primo obiettivo, che riferisce l'errore */ }
  }

  /** Dà un obiettivo al pilota e aspetta il resoconto. Uno per volta per sessione. */
  esegui(idSessione: string, messaggio: string): Promise<EsitoPilota> {
    const p = this.piloti.get(idSessione);
    if (!p) return Promise.resolve({ errore: 'The browser pilot is not available in this session.' });
    if (p.compito) return Promise.resolve({ errore: 'The browser pilot is already working on a goal.' });
    if (p.ozio) { clearTimeout(p.ozio); p.ozio = undefined; }
    if (p.processo && p.contesto > this.limiti.contesto) this.spegni(p);
    try {
      if (!p.processo) this.accendi(p);
    } catch (e) {
      return Promise.resolve({ errore: 'The browser pilot could not start: ' + (e instanceof Error ? e.message : String(e)) });
    }
    return new Promise((risolvi) => {
      p.compito = { risolvi, orologio: setTimeout(() => this.concludi(p, { interrotto: 'tempo' }, true), this.limiti.compitoMs) };
      p.processo?.scrivi(JSON.stringify({ type: 'user', message: { role: 'user', content: messaggio } }));
    });
  }

  /** Ferma il compito in corso (la persona ha preso il browser, o chi l'aveva chiesto non aspetta più): il processo si spegne subito. */
  ferma(idSessione: string): void {
    const p = this.piloti.get(idSessione);
    if (p?.compito) this.concludi(p, { interrotto: 'fermato' }, true);
  }

  chiudiTutti(): void { for (const id of [...this.piloti.keys()]) this.dimentica(id); }

  private accendi(p: Pilota): void {
    const generazione = ++p.generazione;
    p.contesto = 0;
    p.processo = this.lancia(p.avvio, argomentiPilota(p.avvio.fileMcp, this.filePrompt), this.cartella, {
      riga: (t) => { if (p.generazione === generazione) this.suRiga(p, t); },
      fine: (d) => {
        if (p.generazione !== generazione) return;
        p.processo = undefined;
        this.concludi(p, { errore: 'The browser pilot stopped unexpectedly' + (d ? ': ' + d : '.') }, false);
      },
    });
  }

  private spegni(p: Pilota): void {
    p.generazione++;
    if (p.ozio) { clearTimeout(p.ozio); p.ozio = undefined; }
    const processo = p.processo;
    p.processo = undefined;
    p.contesto = 0;
    processo?.chiudi();
  }

  private suRiga(p: Pilota, testo: string): void {
    let m: { type?: string; subtype?: string; is_error?: boolean; result?: unknown; message?: { usage?: Record<string, number | undefined> } };
    try { m = JSON.parse(testo); } catch { return; }
    if (m.type === 'assistant') {
      const u = m.message?.usage;
      if (u) p.contesto = (u.input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.output_tokens ?? 0);
    } else if (m.type === 'result') {
      const riuscito = m.subtype === 'success' && m.is_error !== true;
      this.concludi(p, riuscito ? { testo: String(m.result ?? '') } : { errore: 'The browser pilot failed: ' + String(m.result ?? m.subtype ?? 'unknown error').slice(0, 500) }, false);
    }
  }

  /** Chiude il compito in corso, se c'è, con questo esito; il processo si spegne (subito) o resta acceso per il prossimo (con la scadenza d'ozio). */
  private concludi(p: Pilota, esito: EsitoPilota, spegni: boolean): void {
    const c = p.compito;
    p.compito = undefined;
    if (c) clearTimeout(c.orologio);
    if (spegni) this.spegni(p);
    else if (p.processo) this.armaOzio(p);
    c?.risolvi(esito);
  }

  private armaOzio(p: Pilota): void {
    if (p.ozio) clearTimeout(p.ozio);
    p.ozio = setTimeout(() => this.spegni(p), this.limiti.ozioMs);
    p.ozio.unref?.();
  }
}
