import { realpathSync } from 'node:fs';
import Module from 'node:module';
import { isAbsolute, relative } from 'node:path';
import { ID_HOST, type DalHost, type Domanda, type EstensioneNelHost, type LivelloRegistro, type VersoHost, type VoceScelta } from './Protocollo';

// Il cuore del processo delle estensioni: carica il codice, dà a ogni estensione la sua API «ailab»,
// tiene comandi e voci di stato, porta le domande all'utente. Non sa come viaggiano i messaggi
// (lo decide host.ts), così si prova senza Electron.

export interface Disposable { dispose(): unknown }

/** Il file dei dati di un'estensione (globalState). */
export interface ArchivioDati {
  leggi(cartella: string): Record<string, unknown>;
  scrivi(cartella: string, dati: Record<string, unknown>): Promise<void>;
}

export interface OpzioniRuntime {
  readonly posta: (m: DalHost) => void;
  /** Esegue il file principale e ne restituisce le esportazioni (require). */
  readonly richiedi: (percorso: string) => unknown;
  readonly archivio: ArchivioDati;
}

interface Comando { readonly id: string; readonly fn: (...a: unknown[]) => unknown; readonly questo: unknown }

interface Attiva {
  readonly e: EstensioneNelHost;
  /** La cartella com'è scritta e, se diversa, il suo percorso reale (giunzioni, collegamenti): Node usa quello reale. */
  readonly cartelle: readonly string[];
  readonly contesto: { subscriptions: Disposable[] };
  modulo?: { activate?: (c: unknown) => unknown; deactivate?: () => unknown };
  avvio?: Promise<boolean>;
}

const MASSIMO_TESTO = 2000;
const testo = (x: unknown, massimo = MASSIMO_TESTO) => String(x ?? '').slice(0, massimo);
const descriviErrore = (e: unknown) => testo(e instanceof Error ? (e.stack ?? e.message) : e);

/** Tutte le forme sotto cui Node può vedere i file dell'estensione: com'è scritta, il percorso reale di Node (giunzioni risolte,
 * nomi brevi come RUNNER~1 lasciati) e quello del sistema (nomi lunghi). */
function cartelleDi(cartella: string): string[] {
  const forme = [cartella];
  for (const leggi of [realpathSync, realpathSync.native]) { try { forme.push(leggi(cartella)); } catch { /* cartella mancante */ } }
  return [...new Set(forme)];
}

export const StatusBarAlignment = { Left: 1, Right: 2 } as const;

/** Come vscode.Disposable: smonta qualcosa una volta sola, o più cose insieme con Disposable.from. */
export class DisposableApi implements Disposable {
  private fatto = false;
  constructor(private readonly fn: () => unknown) {}
  static from(...d: Disposable[]): DisposableApi { return new DisposableApi(() => d.forEach((x) => x.dispose())); }
  dispose(): unknown { if (this.fatto) return undefined; this.fatto = true; return this.fn(); }
}

export class Runtime {
  private estensioni = new Map<string, Attiva>();
  private readonly comandi = new Map<string, Comando>();
  private readonly domande = new Map<number, (v: string | number | null) => void>();
  private versioneApp = '';
  private prossimaDomanda = 1;
  private prossimaVoce = 1;

  constructor(private readonly o: OpzioniRuntime) {}

  /** Il messaggio arrivato da AI Lab. */
  async ricevi(m: VersoHost): Promise<void> {
    if (m.tipo === 'avvia') await this.avvia(m.versioneApp, m.estensioni);
    else if (m.tipo === 'esegui') await this.eseguiPerAiLab(m.chiamata, m.comando, m.argomenti);
    else if (m.tipo === 'risposta') { const r = this.domande.get(m.richiesta); this.domande.delete(m.richiesta); r?.(m.valore); }
    else if (m.tipo === 'ping') this.o.posta({ tipo: 'pong', n: m.n });
    else if (m.tipo === 'ferma') { await this.ferma(); this.o.posta({ tipo: 'fermato' }); }
  }

  async avvia(versioneApp: string, estensioni: readonly EstensioneNelHost[]): Promise<void> {
    this.versioneApp = versioneApp;
    this.estensioni = new Map(estensioni.map((e) => [e.id, { e, cartelle: cartelleDi(e.cartella), contesto: { subscriptions: [] } }]));
    for (const e of estensioni) if (!e.allAvvio) this.o.posta({ tipo: 'stato', id: e.id, stato: 'in-attesa', motivo: '' });
    await Promise.all(estensioni.filter((e) => e.allAvvio).map((e) => this.attiva(e.id)));
  }

  /** L'estensione che contiene il file: serve a dare a ogni require('ailab') l'API della sua estensione. */
  estensioneDel(file: string | undefined): string | undefined {
    if (!file) return undefined;
    for (const [id, a] of this.estensioni) {
      for (const c of a.cartelle) {
        // Su Windows maiuscole e minuscole non contano: il percorso reale può differire solo in quelle.
        const r = process.platform === 'win32' ? relative(c.toLowerCase(), file.toLowerCase()) : relative(c, file);
        if (r && !r.startsWith('..') && !isAbsolute(r)) return id;
      }
    }
    return undefined;
  }

  /** L'estensione il cui codice compare in una pila di chiamate (console.log, errori senza padrone). */
  estensioneNellaPila(pila: string): string {
    const p = pila.toLowerCase();
    // Con il separatore dopo la cartella: «C:\est\a» non deve riconoscersi in «C:\est\ab».
    const dentro = (c: string) => [c + '\\', c + '/'].some((x) => p.includes(x.toLowerCase()));
    return [...this.estensioni.values()].find((a) => a.cartelle.some((c) => dentro(c.replace(/[\\/]+$/, ''))))?.e.id ?? ID_HOST;
  }

  /** Attribuisce un errore senza padrone all'estensione che compare nella sua pila. */
  erroreSenzaPadrone(e: unknown): void {
    const pila = descriviErrore(e);
    this.registro(this.estensioneNellaPila(pila), 'errore', pila);
  }

  registro(id: string, livello: LivelloRegistro, t: unknown): void {
    this.o.posta({ tipo: 'registro', id, livello, testo: testo(t) });
  }

  attiva(id: string): Promise<boolean> {
    const a = this.estensioni.get(id);
    if (!a) return Promise.resolve(false);
    a.avvio ??= (async () => {
      try {
        const modulo = this.o.richiedi(a.e.principale) as Attiva['modulo'];
        a.modulo = modulo ?? {};
        if (typeof a.modulo.activate === 'function') await a.modulo.activate(this.contesto(a));
        this.o.posta({ tipo: 'stato', id, stato: 'attiva', motivo: '' });
        return true;
      } catch (e) {
        const motivo = descriviErrore(e);
        this.registro(id, 'errore', motivo);
        this.o.posta({ tipo: 'stato', id, stato: 'errore', motivo });
        return false;
      }
    })();
    return a.avvio;
  }

  /** Esegue un comando, avviando prima l'estensione che lo dichiara se non è ancora partita. */
  async esegui(comando: string, argomenti: readonly unknown[]): Promise<unknown> {
    if (!this.comandi.has(comando)) {
      const chi = [...this.estensioni.values()].find((a) => a.e.comandi.includes(comando));
      if (chi) await this.attiva(chi.e.id);
    }
    const c = this.comandi.get(comando);
    if (!c) throw new Error(`Il comando «${comando}» non esiste.`);
    try {
      return await c.fn.apply(c.questo, [...argomenti]);
    } catch (e) {
      this.registro(c.id, 'errore', descriviErrore(e));
      throw e;
    }
  }

  private async eseguiPerAiLab(chiamata: number, comando: string, argomenti: readonly unknown[]): Promise<void> {
    try {
      const valore = await this.esegui(comando, argomenti);
      try { this.o.posta({ tipo: 'esito', chiamata, ok: true, valore }); }
      catch { this.o.posta({ tipo: 'esito', chiamata, ok: true }); }
    } catch (e) {
      this.o.posta({ tipo: 'esito', chiamata, ok: false, errore: testo(e instanceof Error ? e.message : e, 500) });
    }
  }

  /** Chiama deactivate e smonta ciò che ogni estensione ha messo in subscriptions, dall'ultima cosa alla prima. */
  async ferma(): Promise<void> {
    for (const a of this.estensioni.values()) {
      if (!a.avvio) continue;
      try { await a.modulo?.deactivate?.(); } catch (e) { this.registro(a.e.id, 'errore', descriviErrore(e)); }
      for (const d of [...a.contesto.subscriptions].reverse()) { try { d.dispose(); } catch (e) { this.registro(a.e.id, 'errore', descriviErrore(e)); } }
    }
    for (const r of this.domande.values()) r(null);
    this.domande.clear();
  }

  private chiedi(id: string, domanda: Domanda): Promise<string | number | null> {
    const richiesta = this.prossimaDomanda++;
    return new Promise((risolvi) => {
      this.domande.set(richiesta, risolvi);
      this.o.posta({ tipo: 'chiedi', richiesta, id, domanda });
    });
  }

  private contesto(a: Attiva) {
    const id = a.e.id;
    let dati = this.o.archivio.leggi(a.e.cartellaDati);
    let scrittura = Promise.resolve();
    const log = (livello: LivelloRegistro) => (...x: unknown[]) => this.registro(id, livello, x.map((v) => (typeof v === 'string' ? v : v instanceof Error ? descriviErrore(v) : JSON.stringify(v))).join(' '));
    return Object.assign(a.contesto, {
      extension: { id, version: a.e.versione },
      extensionPath: a.e.cartella,
      globalStoragePath: a.e.cartellaDati,
      globalState: {
        get: <T>(chiave: string, predefinito?: T): T | undefined => (chiave in dati ? (dati[chiave] as T) : predefinito),
        keys: () => Object.keys(dati),
        update: (chiave: string, valore: unknown): Promise<void> => {
          dati = { ...dati };
          if (valore === undefined) delete dati[chiave]; else dati[chiave] = JSON.parse(JSON.stringify(valore)) as unknown;
          const copia = dati;
          scrittura = scrittura.then(() => this.o.archivio.scrivi(a.e.cartellaDati, copia)).catch((e: unknown) => this.registro(id, 'errore', descriviErrore(e)));
          return scrittura;
        },
      },
      log: { info: log('info'), warn: log('avviso'), error: log('errore') },
    });
  }

  /** L'API che riceve chi scrive require('ailab'): una per estensione, così comandi, voci e domande portano il suo nome. */
  api(id: string) {
    const r = this;
    const registerCommand = (comando: string, fn: (...a: unknown[]) => unknown, questo?: unknown): Disposable => {
      if (typeof comando !== 'string' || !comando) throw new Error('registerCommand: il comando deve essere un testo.');
      if (typeof fn !== 'function') throw new Error(`registerCommand: «${comando}» deve avere una funzione.`);
      if (r.comandi.has(comando)) throw new Error(`Il comando «${comando}» esiste già.`);
      r.comandi.set(comando, { id, fn, questo });
      return { dispose: () => { if (r.comandi.get(comando)?.fn === fn) r.comandi.delete(comando); } };
    };

    const createStatusBarItem = (allineamento?: unknown, priorita?: unknown) => {
      const chiave = `${id}#${r.prossimaVoce++}`;
      const stato = { testo: '', suggerimento: '', comando: '', visibile: false, eliminata: false };
      let programmata = false;
      const voce = {
        id: chiave,
        alignment: allineamento === StatusBarAlignment.Right || allineamento === 'right' ? StatusBarAlignment.Right : StatusBarAlignment.Left,
        priority: typeof priorita === 'number' && Number.isFinite(priorita) ? priorita : 0,
        get text() { return stato.testo; },
        set text(v: string) { stato.testo = testo(v, 200); aggiorna(); },
        get tooltip() { return stato.suggerimento; },
        set tooltip(v: string) { stato.suggerimento = testo(v, 1000); aggiorna(); },
        get command() { return stato.comando; },
        set command(v: string | { command: string } | undefined) { stato.comando = typeof v === 'string' ? v : v && typeof v === 'object' ? testo(v.command, 100) : ''; aggiorna(); },
        show() { stato.visibile = true; aggiorna(); },
        hide() { stato.visibile = false; aggiorna(); },
        dispose() { stato.eliminata = true; r.o.posta({ tipo: 'voceVia', chiave }); },
      };
      // Più cambi di fila (testo, suggerimento, show) diventano un messaggio solo.
      function aggiorna() {
        if (programmata || stato.eliminata) return;
        programmata = true;
        queueMicrotask(() => {
          programmata = false;
          if (stato.eliminata) return;
          if (!stato.visibile) { r.o.posta({ tipo: 'voceVia', chiave }); return; }
          r.o.posta({ tipo: 'voce', voce: { chiave, id, allineamento: voce.alignment === StatusBarAlignment.Right ? 'destra' : 'sinistra', priorita: voce.priority, testo: stato.testo, suggerimento: stato.suggerimento, comando: stato.comando } });
        });
      }
      return voce;
    };

    // Come in VS Code: (messaggio, opzioni?, ...scelte), con scelte testo o { title }.
    const messaggio = (livello: LivelloRegistro) => async (testoMessaggio: unknown, ...resto: unknown[]) => {
      const scelte = resto.filter((x) => typeof x === 'string' || (x && typeof x === 'object' && typeof (x as { title?: unknown }).title === 'string'));
      const titoli = scelte.map((x) => (typeof x === 'string' ? x : (x as { title: string }).title).slice(0, 60)).slice(0, 5);
      const v = await r.chiedi(id, { tipo: 'messaggio', livello, testo: testo(testoMessaggio, 1000), scelte: titoli });
      const i = typeof v === 'string' ? titoli.indexOf(v) : -1;
      return i >= 0 ? scelte[i] : undefined;
    };

    const showQuickPick = async (elementi: unknown, opzioni?: { placeHolder?: string; title?: string }) => {
      const lista = await Promise.resolve(elementi);
      if (!Array.isArray(lista)) throw new Error('showQuickPick: gli elementi devono essere un elenco.');
      const voci: VoceScelta[] = lista.slice(0, 1000).map((x: unknown) => {
        if (typeof x === 'string') return { etichetta: testo(x, 200), descrizione: '', dettaglio: '' };
        const o = (x ?? {}) as { label?: unknown; description?: unknown; detail?: unknown };
        return { etichetta: testo(o.label, 200), descrizione: testo(o.description ?? '', 200), dettaglio: testo(o.detail ?? '', 300) };
      });
      const v = await r.chiedi(id, { tipo: 'scelta', titolo: testo(opzioni?.title ?? '', 120), segnaposto: testo(opzioni?.placeHolder ?? '', 120), voci });
      return typeof v === 'number' && v >= 0 && v < voci.length ? (lista[v] as unknown) : undefined;
    };

    return Object.freeze({
      get version() { return r.versioneApp; },
      StatusBarAlignment,
      Disposable: DisposableApi,
      commands: Object.freeze({
        registerCommand,
        executeCommand: (comando: string, ...argomenti: unknown[]) => r.esegui(comando, argomenti),
        getCommands: async () => [...r.comandi.keys()],
      }),
      window: Object.freeze({
        createStatusBarItem,
        showInformationMessage: messaggio('info'),
        showWarningMessage: messaggio('avviso'),
        showErrorMessage: messaggio('errore'),
        showQuickPick,
      }),
    });
  }
}

/**
 * require('ailab') non è un pacchetto: dà l'API dell'estensione a cui appartiene il file che lo chiede
 * (come require('vscode')). Restituisce la funzione che toglie l'aggancio.
 */
export function installaAilab(runtime: Runtime): () => void {
  const caricatore = Module as unknown as { _load: (richiesta: string, genitore: { filename?: string } | undefined, principale: boolean) => unknown };
  const originale = caricatore._load;
  const api = new Map<string, unknown>();
  caricatore._load = function (richiesta, genitore, principale) {
    if (richiesta !== 'ailab') return originale.call(this, richiesta, genitore, principale);
    const id = runtime.estensioneDel(genitore?.filename);
    if (id === undefined) throw new Error('require(\'ailab\') funziona solo dentro un\'estensione.');
    let a = api.get(id);
    if (!a) { a = runtime.api(id); api.set(id, a); }
    return a;
  };
  return () => { caricatore._load = originale; };
}
