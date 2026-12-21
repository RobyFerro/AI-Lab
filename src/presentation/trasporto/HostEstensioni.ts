import { utilityProcess, type BrowserWindow, type UtilityProcess } from 'electron';
import { join } from 'node:path';
import type { EstensioneDaAvviare, IHostEstensioni, StatoNelHost } from '../../application/Estensioni/IHostEstensioni';
import { Canali, type EventoEstensioniDto, type RichiestaEstensioneDto, type RigaRegistroEstensioniDto, type StatoEstensioniDto } from '../contracts/api';
import type { DalHost, VersoHost, VoceStato } from '../host-estensioni/Protocollo';
import { t } from '../lingua/i18n';

/** Ogni quanto si chiede al processo se risponde, e dopo quanto silenzio lo si considera bloccato. */
const PING_MS = 5_000;
const BLOCCATO_MS = 20_000;
/** Quante volte il processo si riavvia da solo in FINESTRA_CADUTE_MS; alla caduta dopo, resta fermo. */
const MASSIMO_RIAVVII = 3;
const FINESTRA_CADUTE_MS = 3 * 60_000;
const ATTESA_RIAVVIO_MS = 1_000;
/** Quanto si aspetta che le estensioni si chiudano (deactivate) prima di fermare il processo. */
const ATTESA_FERMA_MS = 2_000;
const MASSIMO_REGISTRO = 500;
const ATTESA_COMANDO_MS = 5 * 60_000;

export interface OpzioniHostEstensioni {
  readonly spento: boolean;
  readonly versioneApp: string;
  /** Il programma del processo (out/main/hostEstensioni.js). */
  readonly script: string;
  /** Dove ogni estensione tiene i suoi dati: una sottocartella per id. */
  readonly cartellaDati: string;
  readonly finestra: () => BrowserWindow | null;
}

/**
 * Il processo delle estensioni, visto da AI Lab: lo avvia, lo sorveglia (si riavvia se cade o non risponde,
 * fino a un limite), inoltra alla finestra voci di stato, domande e registro, e alle estensioni i comandi.
 */
export class HostEstensioni implements IHostEstensioni {
  readonly spento: boolean;
  readonly versioneApp: string;
  private processo: UtilityProcess | null = null;
  /** Il processo che si sta chiudendo (deactivate): se ne ascolta ancora il registro. */
  private uscente: UtilityProcess | null = null;
  /** Cresce a ogni avvia: un riavvio superato da uno più recente non parte. */
  private generazione = 0;
  private desiderate: readonly EstensioneDaAvviare[] = [];
  private readonly stati = new Map<string, StatoNelHost>();
  private readonly voci = new Map<string, VoceStato>();
  private readonly richieste = new Map<number, RichiestaEstensioneDto>();
  private readonly chiamate = new Map<number, (r: { ok: boolean; valore?: unknown; errore?: string }) => void>();
  private registro: RigaRegistroEstensioniDto[] = [];
  private cadute: number[] = [];
  private prossimaChiamata = 1;
  private ultimoPong = 0;
  private sorveglianza: NodeJS.Timeout | undefined;
  private riavvio: NodeJS.Timeout | undefined;
  private chiuso = false;

  constructor(private readonly o: OpzioniHostEstensioni) {
    this.spento = o.spento;
    this.versioneApp = o.versioneApp;
  }

  avvia(estensioni: readonly EstensioneDaAvviare[]): void {
    this.desiderate = estensioni;
    this.cadute = [];
    if (this.spento || this.chiuso) return;
    const g = ++this.generazione;
    this.stati.clear();
    for (const e of estensioni) this.stati.set(e.id, { stato: 'in-attesa', motivo: '' });
    this.avvisa({ tipo: 'cambiate' });
    // Le estensioni in esecuzione si chiudono come all'uscita (deactivate), poi partono quelle nuove.
    void this.fermaGentile().then(() => {
      if (g !== this.generazione || this.chiuso || this.processo || !estensioni.length) return;
      this.parti();
      this.avvisa({ tipo: 'cambiate' });
    });
  }

  statoDi(id: string): StatoNelHost | undefined {
    return this.stati.get(id);
  }

  /** Lo stato per una finestra appena aperta (o ricaricata). */
  stato(): StatoEstensioniDto {
    return { voci: [...this.voci.values()], richieste: [...this.richieste.values()], registro: this.registro };
  }

  /** Esegue il comando di un'estensione per conto dell'utente (palette, voce di stato). */
  esegui(comando: string, argomenti: readonly unknown[]): Promise<{ ok: boolean; valore?: unknown; errore?: string }> {
    const p = this.processo;
    if (!p) return Promise.resolve({ ok: false, errore: t('estensioni:host.nonAttivo') });
    const chiamata = this.prossimaChiamata++;
    return new Promise((risolvi) => {
      const scadenza = setTimeout(() => { this.chiamate.delete(chiamata); risolvi({ ok: false, errore: t('estensioni:host.tempo') }); }, ATTESA_COMANDO_MS);
      this.chiamate.set(chiamata, (r) => { clearTimeout(scadenza); risolvi(r); });
      this.manda({ tipo: 'esegui', chiamata, comando, argomenti });
    });
  }

  /** La risposta dell'utente a una domanda di un'estensione. */
  rispondi(richiesta: number, valore: string | number | null): void {
    if (!this.richieste.delete(richiesta)) return;
    this.avvisa({ tipo: 'richiestaChiusa', richiesta });
    this.manda({ tipo: 'risposta', richiesta, valore });
  }

  /** All'uscita di AI Lab: le estensioni hanno un attimo per chiudersi, poi il processo si ferma. */
  async chiudi(): Promise<void> {
    this.chiuso = true;
    await this.fermaGentile();
  }

  /** Chiede al processo di chiudersi (deactivate, subscriptions); passato ATTESA_FERMA_MS lo ferma comunque. */
  private async fermaGentile(): Promise<void> {
    const p = this.processo;
    this.fermaProcesso(false);
    if (!p) return;
    this.uscente = p;
    await new Promise<void>((fine) => {
      const basta = setTimeout(() => { p.kill(); fine(); }, ATTESA_FERMA_MS);
      p.once('exit', () => { clearTimeout(basta); fine(); });
      try { p.postMessage({ tipo: 'ferma' } satisfies VersoHost); } catch { p.kill(); }
    });
    if (this.uscente === p) this.uscente = null;
  }

  private parti(): void {
    const p = utilityProcess.fork(this.o.script, [], { serviceName: 'AI Lab - estensioni', stdio: 'pipe' });
    this.processo = p;
    this.ultimoPong = Date.now();
    const riga = (livello: RigaRegistroEstensioniDto['livello']) => (d: Buffer) => { for (const r of String(d).split(/\r?\n/)) if (r.trim()) this.scrivi('', livello, r); };
    p.stdout?.on('data', riga('info'));
    p.stderr?.on('data', riga('errore'));
    p.on('message', (m: DalHost) => {
      if (this.processo === p) this.ricevi(m);
      else if (this.uscente === p && m.tipo === 'registro') this.scrivi(m.id, m.livello, m.testo);
    });
    p.on('exit', (codice) => { if (this.processo === p) this.caduto(codice); });
    this.manda({
      tipo: 'avvia',
      versioneApp: this.versioneApp,
      estensioni: this.desiderate.map((e) => ({ ...e, cartellaDati: join(this.o.cartellaDati, e.id) })),
    });
    let n = 0;
    this.sorveglianza = setInterval(() => {
      if (Date.now() - this.ultimoPong > BLOCCATO_MS) { this.scrivi('', 'errore', t('estensioni:host.bloccato', { secondi: BLOCCATO_MS / 1000 })); p.kill(); return; }
      this.manda({ tipo: 'ping', n: ++n });
    }, PING_MS);
  }

  private ricevi(m: DalHost): void {
    switch (m.tipo) {
      case 'pong': this.ultimoPong = Date.now(); return;
      case 'stato': this.stati.set(m.id, { stato: m.stato, motivo: m.motivo }); this.avvisa({ tipo: 'cambiate' }); return;
      case 'registro': this.scrivi(m.id, m.livello, m.testo); return;
      case 'voce': this.voci.set(m.voce.chiave, m.voce); this.avvisaVoci(); return;
      case 'voceVia': if (this.voci.delete(m.chiave)) this.avvisaVoci(); return;
      case 'chiedi': {
        const r: RichiestaEstensioneDto = { richiesta: m.richiesta, id: m.id, domanda: m.domanda };
        this.richieste.set(m.richiesta, r);
        this.avvisa({ tipo: 'richiesta', richiesta: r });
        return;
      }
      case 'esito': { const c = this.chiamate.get(m.chiamata); this.chiamate.delete(m.chiamata); c?.(m); return; }
      default: return;
    }
  }

  private caduto(codice: number): void {
    this.scrivi('', 'errore', t('estensioni:host.caduto', { codice }));
    this.fermaProcesso();
    if (this.chiuso) return;
    const adesso = Date.now();
    this.cadute = [...this.cadute.filter((x) => adesso - x < FINESTRA_CADUTE_MS), adesso];
    if (this.cadute.length > MASSIMO_RIAVVII) {
      const motivo = t('estensioni:host.troppeCadute', { volte: this.cadute.length });
      this.scrivi('', 'errore', motivo);
      for (const e of this.desiderate) this.stati.set(e.id, { stato: 'errore', motivo });
      this.avvisa({ tipo: 'cambiate' });
      return;
    }
    this.riavvio = setTimeout(() => { if (!this.chiuso && !this.processo && this.desiderate.length) { this.parti(); this.avvisa({ tipo: 'cambiate' }); } }, ATTESA_RIAVVIO_MS);
  }

  /** Stacca il processo (e lo ferma, se uccidi) e dimentica ciò che veniva da lui: voci, domande aperte, comandi in corso. */
  private fermaProcesso(uccidi = true): void {
    clearInterval(this.sorveglianza);
    clearTimeout(this.riavvio);
    const p = this.processo;
    this.processo = null;
    if (p && uccidi) p.kill();
    for (const c of this.chiamate.values()) c({ ok: false, errore: t('estensioni:host.fermato') });
    this.chiamate.clear();
    for (const r of this.richieste.keys()) this.avvisa({ tipo: 'richiestaChiusa', richiesta: r });
    this.richieste.clear();
    if (this.voci.size) { this.voci.clear(); this.avvisaVoci(); }
  }

  private manda(m: VersoHost): void {
    try { this.processo?.postMessage(m); } catch (e) { this.scrivi('', 'errore', e instanceof Error ? e.message : String(e)); }
  }

  private scrivi(id: string, livello: RigaRegistroEstensioniDto['livello'], testo: string): void {
    const riga: RigaRegistroEstensioniDto = { ora: new Date().toISOString(), id, livello, testo };
    this.registro = [...this.registro.slice(-(MASSIMO_REGISTRO - 1)), riga];
    this.avvisa({ tipo: 'registro', riga });
  }

  private avvisaVoci(): void {
    this.avvisa({ tipo: 'voci', voci: [...this.voci.values()] });
  }

  private avvisa(e: EventoEstensioniDto): void {
    const f = this.o.finestra();
    if (f && !f.isDestroyed()) f.webContents.send(Canali.estensioniEvento, e);
  }
}
