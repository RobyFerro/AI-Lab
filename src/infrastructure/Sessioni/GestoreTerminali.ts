import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawn, type IPty } from 'node-pty';
import type { Sessione } from '../../domain/Sessioni/Aggregates/Sessione';
import type { EventoAgente } from '../../domain/Sessioni/Policies/CicloStato';
import { Result } from '../../application/Common/Results/Result';
import { ATTESA_FIDUCIA_CARTELLA, type EsitoAvvio, type IAvviatoreAgenti, type ITerminali, type OpzioniAvvio } from '../../application/Sessioni/IAvviatoreAgenti';
import { chiedeFiducia } from './Agenti/FiduciaClaude';
import { MotiviAvvio, SessioniErrors } from '../../application/Sessioni/SessioniErrors';
import { comandoAgente } from './Agenti/ComandoAgente';
import { fuoriDalProxy, impostazioniHook, SCRIPT_HOOK } from './Agenti/HookClaude';
import { ambienteDiServizio, ambientePerChat, ambientePerImpostazioni, applicaAmbiente } from '../../domain/Ambiente/Policies/OpzioniClaude';
import type { CanaleHook } from './CanaleHook';
import type { CanaleBrowser } from './CanaleBrowser';
import { argomentiMcpCodex, configMcpClaude, PERMESSI_BROWSER, SCRIPT_MCP_BROWSER, type ContestoMcp } from './Agenti/McpBrowser';
import { accettaHookHttp, accettaPilota, versioneClaude } from './Agenti/VersioneClaude';
import { impronta } from './Agenti/Impronta';
import type { PilotaBrowser } from './Agenti/PilotaBrowser';
import { trovaEseguibile } from './Eseguibili';
import { ARGOMENTI_CHAT, percorsoRegistro, type ChatClaude } from './Chat/ChatClaude';

const MAX_STORICO = 256_000;

/** Una sessione aperta: in un pseudo-terminale, o in chat (il processo lo tiene ChatClaude). */
interface Processo { pty?: IPty; storico: string; }

/** Tiene la coda dello storico; se il taglio cade dentro una sequenza OSC o DCS (es. un'immagine), ne scarta il resto, che riaprendo comparirebbe come testo. */
export function taglia(storico: string): string {
  if (storico.length <= MAX_STORICO) return storico;
  const coda = storico.slice(-MAX_STORICO);
  const ESC = String.fromCharCode(27), BEL = String.fromCharCode(7);
  const fine = [coda.indexOf(BEL), coda.indexOf(ESC + '\\')].filter((i) => i >= 0);
  const primaFine = fine.length ? Math.min(...fine) : -1;
  const inizi = [coda.indexOf(ESC + ']'), coda.indexOf(ESC + 'P')].filter((i) => i >= 0);
  const primoInizio = inizi.length ? Math.min(...inizi) : Infinity;
  if (primaFine >= 0 && primaFine < primoInizio) return coda.slice(primaFine + (coda[primaFine] === BEL ? 1 : 2));
  return coda;
}

/** I processi delle sessioni, ciascuno nel suo pseudo-terminale (ConPTY). Vivono solo finché vive AI Lab. */
export class GestoreTerminali implements IAvviatoreAgenti, ITerminali {
  private readonly processi = new Map<string, Processo>();
  /** Le sessioni fermate dall'utente: la loro uscita non è un errore. */
  private readonly interrotte = new Set<string>();
  private readonly ascoltatori: ((id: string, dati: string) => void)[] = [];
  private readonly scriptHook: string;
  private readonly scriptMcp: string;

  constructor(
    private readonly canale: CanaleHook,
    private readonly cartellaTemporanea: string,
    private readonly suUscita: (idSessione: string, evento: EventoAgente) => void,
    private readonly canaleBrowser?: CanaleBrowser,
    private readonly pilota?: PilotaBrowser,
    private readonly chat?: ChatClaude,
  ) {
    mkdirSync(cartellaTemporanea, { recursive: true });
    // Il nome porta l'impronta del contenuto: la cartella è comune a ogni AI Lab aperto, anche di versioni diverse.
    this.scriptHook = join(cartellaTemporanea, `ade-hook-${impronta(SCRIPT_HOOK)}.cjs`);
    writeFileSync(this.scriptHook, SCRIPT_HOOK);
    this.scriptMcp = join(cartellaTemporanea, `ailab-browser-mcp-${impronta(SCRIPT_MCP_BROWSER)}.cjs`);
    writeFileSync(this.scriptMcp, SCRIPT_MCP_BROWSER);
  }

  avvia(sessione: Sessione, opzioni: OpzioniAvvio): Result<EsitoAvvio> {
    const d = sessione.istantanea;
    const fileImpostazioniClaude = join(this.cartellaTemporanea, `${d.id}.json`);
    const programmaClaude = d.agente === 'claude' ? opzioni.programma ?? trovaEseguibile('claude') : undefined;
    // Il pilota del browser (browser_task) solo nelle sessioni Claude, e solo con una versione di Claude Code con cui è provato.
    const colPilota = !!this.pilota && !!this.canaleBrowser && !!programmaClaude && accettaPilota(versioneClaude(programmaClaude));
    // Il browser di AI Lab come server MCP della sessione: l'agente lo avvia da sé, con la chiave di questa sessione.
    const mcp: ContestoMcp | undefined = this.canaleBrowser
      ? { eseguibile: process.execPath, script: this.scriptMcp, tubo: this.canaleBrowser.tubo, token: this.canaleBrowser.tokenPer(d.id), sessione: d.id, profilo: colPilota ? 'completo' : 'diretto' }
      : undefined;
    let fileMcpClaude: string | undefined;
    if (mcp && d.agente === 'claude') { fileMcpClaude = join(this.cartellaTemporanea, `${d.id}.mcp.json`); writeFileSync(fileMcpClaude, configMcpClaude(mcp)); }
    let fileMcpPilota: string | undefined;
    if (mcp && colPilota) { fileMcpPilota = join(this.cartellaTemporanea, `${d.id}.pilota.mcp.json`); writeFileSync(fileMcpPilota, configMcpClaude({ ...mcp, profilo: 'pilota' })); }
    const argomentiCodex = mcp && d.agente === 'codex' ? argomentiMcpCodex(mcp) : undefined;
    const comando = comandoAgente(sessione, { riprendi: opzioni.riprendi, fileImpostazioniClaude, fileMcpClaude, argomentiCodex });
    const programma = opzioni.programma ?? trovaEseguibile(comando.programma);
    if (!programma) return Result.failure(SessioniErrors.AvvioFallito(comando.programma, MotiviAvvio.nonNelPath()));
    if (d.agente === 'codex' && !opzioni.programma && !trovaEseguibile('codex')) return Result.failure(SessioniErrors.AvvioFallito('codex', MotiviAvvio.codexAssente()));

    let hookHttp: string | undefined;
    if (d.agente === 'claude') {
      const node = trovaEseguibile('node');
      if (!node) return Result.failure(SessioniErrors.AvvioFallito('node', MotiviAvvio.nodeAssente()));
      // Gli hook per chiamata locale, se questa versione di Claude Code li conosce: senza, ogni evento avvia node e Claude lo aspetta.
      hookHttp = accettaHookHttp(versioneClaude(programma)) ? this.canale.urlPer(d.id) : undefined;
      writeFileSync(fileImpostazioniClaude, impostazioniHook(node, this.scriptHook, ambientePerImpostazioni(opzioni.ambiente ?? {}), mcp ? PERMESSI_BROWSER : [], hookHttp));
    }

    const env = { ...(hookHttp ? fuoriDalProxy(applicaAmbiente(process.env, opzioni.ambiente ?? {})) : applicaAmbiente(process.env, opzioni.ambiente ?? {})), ADE_PIPE: this.canale.tubo, ADE_TOKEN: this.canale.token, ADE_SESSIONE: d.id };
    if (d.agente === 'claude' && opzioni.interfaccia === 'chat' && this.chat) {
      // In chat Claude Code non chiede di fidarsi della cartella (modalità programmatica): nessuna attesa iniziale.
      this.processi.set(d.id, { storico: '' });
      this.chat.avvia(d.id, { programma, argomenti: [...ARGOMENTI_CHAT, ...comando.argomenti], cartella: d.cartella, ambiente: ambientePerChat(env, opzioni.ambiente ?? {}), conversazione: percorsoRegistro(d.cartella, d.idConversazione, env), ...(opzioni.riprendi ? { registro: percorsoRegistro(d.cartella, d.idConversazione, env) } : {}) }, (codice) => {
        this.processi.delete(d.id);
        this.pilota?.dimentica(d.id);
        this.suUscita(d.id, { tipo: 'uscita', codice: codice ?? 1, interrotta: this.interrotte.delete(d.id) });
      });
      if (fileMcpPilota && programmaClaude) this.pilota?.registra(d.id, { programma: programmaClaude, fileMcp: fileMcpPilota, ambiente: ambienteDiServizio(process.env, opzioni.ambiente ?? {}) });
      return Result.success({});
    }

    try {
      const p = spawn(programma, [...comando.argomenti], {
        name: 'xterm-256color',
        useConptyDll: true,
        cols: Math.max(20, opzioni.colonne),
        rows: Math.max(5, opzioni.righe),
        cwd: d.cartella,
        // Le variabili di AI Lab vanno per ultime: nessuna opzione può sostituirle.
        env,
      });
      const processo: Processo = { pty: p, storico: '' };
      this.processi.set(d.id, processo);
      p.onData((dati) => {
        processo.storico = taglia(processo.storico + dati);
        for (const a of this.ascoltatori) a(d.id, dati);
      });
      // Il pilota usa lo stesso Claude Code e lo stesso ambiente della sessione (account, rete); parte solo al primo obiettivo.
      if (fileMcpPilota && programmaClaude) this.pilota?.registra(d.id, { programma: programmaClaude, fileMcp: fileMcpPilota, ambiente: ambienteDiServizio(process.env, opzioni.ambiente ?? {}) });
      p.onExit(({ exitCode }) => {
        this.processi.delete(d.id);
        this.pilota?.dimentica(d.id);
        this.suUscita(d.id, { tipo: 'uscita', codice: exitCode, interrotta: this.interrotte.delete(d.id) });
      });
      const inAttesa = d.agente === 'claude' && chiedeFiducia(d.cartella) ? ATTESA_FIDUCIA_CARTELLA : undefined;
      return Result.success(inAttesa ? { inAttesa } : {});
    } catch (e) {
      return Result.failure(SessioniErrors.AvvioFallito(comando.programma, e instanceof Error ? e.message : String(e)));
    }
  }

  interrompi(idSessione: string): void {
    const p = this.processi.get(idSessione);
    if (!p) return;
    this.interrotte.add(idSessione);
    if (p.pty) p.pty.kill();
    else this.chat?.chiudi(idSessione);
  }
  eVivo(idSessione: string): boolean { return this.processi.has(idSessione); }

  scrivi(idSessione: string, dati: string): void { this.processi.get(idSessione)?.pty?.write(dati); }
  dimensiona(idSessione: string, colonne: number, righe: number): void {
    if (colonne > 0 && righe > 0) this.processi.get(idSessione)?.pty?.resize(colonne, righe);
  }
  storico(idSessione: string): string { return this.processi.get(idSessione)?.storico ?? ''; }
  suDati(ascoltatore: (id: string, dati: string) => void): void { this.ascoltatori.push(ascoltatore); }

  /** Quanti processi di sessione sono vivi adesso: decide se la chiusura dell'app chiede conferma. */
  quantiVivi(): number { return this.processi.size; }

  chiudiTutti(): void { for (const p of this.processi.values()) p.pty?.kill(); this.chat?.chiudiTutti(); }
}
