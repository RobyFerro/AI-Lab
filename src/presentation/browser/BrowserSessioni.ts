import { app, nativeImage, session, WebContentsView, type BrowserWindow, type WebContents } from 'electron';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Canali, type AzioneScheda, type ComandoBrowser, type LimitiDto, type StatoBrowserDto } from '../contracts/api';
import { httpOk, normalizzaIndirizzo } from './Indirizzi';
import { alberoPagina, centroDi, compila, finestraPagina, testoPagina, type OpzioniAlbero } from './ScriptPagina';
import { modificatori, sequenza, type Tasto } from './Tasti';

/** Profilo del browser: separato da quello di AI Lab e da qualunque browser dell'utente; resta fra le aperture (accessi compresi). */
const PARTIZIONE = 'persist:ailab-browser';
/** Mondo JavaScript isolato: gli script di AI Lab non condividono variabili con quelli della pagina. */
const MONDO = 1001;
/** Lato massimo delle schermate e numero massimo di pixel (come le immagini che un modello legge bene). */
const LATO_MASSIMO = 1568;
const PIXEL_MASSIMI = 1_150_000;
const pausa = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
/** Misura di una scheda mai mostrata: la pagina deve avere una finestra vera anche quando nessuno la guarda. */
const MISURA_NASCOSTA = { width: 1024, height: 768 };

/** Risposta a uno strumento: contenuto MCP (testo o immagine) oppure un errore da mostrare all'agente. */
export interface RispostaBrowser { readonly contenuto?: readonly unknown[]; readonly errore?: string }

interface Messaggio { livello: string; testo: string; dove: string }
interface Richiesta { metodo: string; url: string; tipo: string; stato: string }
interface Scheda {
  readonly id: number;
  readonly vista: WebContentsView;
  console: Messaggio[];
  readonly rete: Map<string, Richiesta>;
  /** Pixel della schermata per pixel CSS: per riportare le coordinate dell'agente alla pagina. */
  fattore: number;
}
interface BrowserSessione {
  schede: Scheda[];
  attiva: number | null;
  prossima: number;
  limiti: LimitiDto | null;
  /** L'ultima misura vista dal pannello: le schede nascoste la tengono, fuori dall'area visibile. */
  misura: { width: number; height: number };
  agenteFino: number;
  readonly immagini: Map<string, Buffer>;
  prossimaImmagine: number;
}

type Argomenti = Record<string, unknown>;
const testo = (t: string): RispostaBrowser => ({ contenuto: [{ type: 'text', text: t }] });

/** I browser delle sessioni: ognuno con le sue schede, disegnato sopra la finestra dove il pannello gli fa posto. */
export class BrowserSessioni {
  private readonly sessioni = new Map<string, BrowserSessione>();

  constructor(private readonly finestra: () => BrowserWindow | null) {
    const s = session.fromPartition(PARTIZIONE);
    // Niente fotocamera, microfono, posizione, notifiche…; niente download.
    s.setPermissionRequestHandler((_wc, _permesso, risposta) => risposta(false));
    s.setPermissionCheckHandler(() => false);
    s.on('will-download', (e) => e.preventDefault());
  }

  // ---- sessioni e schede ----

  private browserDi(id: string): BrowserSessione {
    let b = this.sessioni.get(id);
    if (!b) { b = { schede: [], attiva: null, prossima: 1, limiti: null, misura: { ...MISURA_NASCOSTA }, agenteFino: 0, immagini: new Map(), prossimaImmagine: 1 }; this.sessioni.set(id, b); }
    return b;
  }

  private nuovaScheda(id: string): Scheda {
    const b = this.browserDi(id);
    const vista = new WebContentsView({ webPreferences: { partition: PARTIZIONE, sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } });
    vista.setBackgroundColor('#ffffff');
    const wc = vista.webContents;
    const scheda: Scheda = { id: b.prossima++, vista, console: [], rete: new Map(), fattore: 1 };
    // Un link che apre una finestra nuova diventa una scheda nuova, come in un browser.
    wc.setWindowOpenHandler(({ url }) => {
      if (httpOk(url)) { const n = this.nuovaScheda(id); this.attiva(id, n.id); void n.vista.webContents.loadURL(url); }
      return { action: 'deny' };
    });
    const soloHttp = (e: { preventDefault(): void }, url: string) => { if (!httpOk(url)) e.preventDefault(); };
    wc.on('will-navigate', soloHttp);
    wc.on('will-redirect', soloHttp);
    const avvisa = () => this.mandaStato(id);
    for (const ev of ['did-navigate', 'did-navigate-in-page', 'page-title-updated', 'did-start-loading', 'did-stop-loading'] as const) wc.on(ev as 'did-start-loading', avvisa);
    this.collegaDebugger(scheda);
    // Una scheda che non si vede, o che l'agente sta usando, non tiene la tastiera: torna alla finestra (al terminale).
    // Senza, il fuoco resta alla vista nativa e il clic sul terminale non basta a riprenderlo.
    wc.on('focus', () => {
      const b = this.browserDi(id);
      if (!b.limiti || b.attiva !== scheda.id || Date.now() < b.agenteFino) this.restituisciFuoco();
    });
    this.finestra()?.contentView.addChildView(vista);
    b.schede.push(scheda);
    b.attiva = scheda.id;
    this.aggiornaViste(id);
    return scheda;
  }

  /** Il protocollo di Chrome: input veri, console, rete, schermate, JavaScript. */
  private collegaDebugger(s: Scheda): void {
    const d = s.vista.webContents.debugger;
    try { d.attach('1.3'); } catch { return; }
    for (const dominio of ['Runtime.enable', 'Log.enable', 'Network.enable', 'Page.enable']) void d.sendCommand(dominio).catch(() => undefined);
    d.on('message', (_e, metodo: string, p: any) => {
      if (metodo === 'Runtime.consoleAPICalled') {
        const t = (p.args ?? []).map((a: any) => (a.value !== undefined ? (typeof a.value === 'string' ? a.value : JSON.stringify(a.value)) : a.description ?? a.type)).join(' ');
        const f = p.stackTrace?.callFrames?.[0];
        this.registra(s, { livello: p.type === 'warning' ? 'warn' : p.type, testo: t, dove: f ? `${f.url}:${f.lineNumber + 1}` : '' });
      } else if (metodo === 'Runtime.exceptionThrown') {
        const x = p.exceptionDetails ?? {};
        this.registra(s, { livello: 'error', testo: x.exception?.description ?? x.text ?? 'Uncaught exception', dove: x.url ? `${x.url}:${(x.lineNumber ?? 0) + 1}` : '' });
      } else if (metodo === 'Log.entryAdded') {
        const e = p.entry ?? {};
        this.registra(s, { livello: e.level === 'warning' ? 'warn' : e.level ?? 'info', testo: e.text ?? '', dove: e.url ?? '' });
      } else if (metodo === 'Network.requestWillBeSent') {
        s.rete.set(p.requestId, { metodo: p.request?.method ?? '', url: p.request?.url ?? '', tipo: p.type ?? '', stato: 'pending' });
        if (s.rete.size > 1000) s.rete.delete(s.rete.keys().next().value!);
      } else if (metodo === 'Network.responseReceived') {
        const r = s.rete.get(p.requestId);
        if (r) { r.stato = String(p.response?.status ?? ''); r.tipo = p.type ?? r.tipo; }
      } else if (metodo === 'Network.loadingFailed') {
        const r = s.rete.get(p.requestId);
        if (r) r.stato = 'failed: ' + (p.errorText ?? '') + (p.canceled ? ' (canceled)' : '');
      }
    });
  }
  private registra(s: Scheda, m: Messaggio): void {
    // Avvisi di Electron sul suo stesso funzionamento: non sono della pagina.
    if (m.testo.startsWith('Electron Security Warning')) return;
    s.console.push({ ...m, testo: m.testo.slice(0, 2000) });
    if (s.console.length > 1000) s.console.shift();
  }

  private attiva(id: string, idScheda: number): void { const b = this.browserDi(id); if (b.schede.some((s) => s.id === idScheda)) { b.attiva = idScheda; this.aggiornaViste(id); } }

  private chiudiScheda(id: string, idScheda: number): boolean {
    const b = this.browserDi(id);
    const i = b.schede.findIndex((s) => s.id === idScheda);
    if (i < 0) return false;
    const [s] = b.schede.splice(i, 1);
    this.finestra()?.contentView.removeChildView(s!.vista);
    s!.vista.webContents.close();
    if (b.attiva === idScheda) b.attiva = b.schede[Math.min(i, b.schede.length - 1)]?.id ?? null;
    this.aggiornaViste(id);
    return true;
  }

  /**
   * Si vede solo la scheda attiva, e solo dove e quando il pannello le fa posto. Le altre restano accese e a grandezza piena
   * nell'angolo in basso a destra, con un solo pixel dentro la finestra: una vista spenta non disegna, e una tutta fuori
   * dalla finestra viene ridotta a zero; in entrambi i casi l'agente non potrebbe leggerla né fotografarla.
   */
  private aggiornaViste(id: string): void {
    const b = this.browserDi(id);
    if (b.limiti) b.misura = { width: b.limiti.width, height: b.limiti.height };
    for (const s of b.schede) {
      const mostra = !!b.limiti && s.id === b.attiva;
      s.vista.setBounds(mostra ? b.limiti! : this.posizioneNascosta(b));
      s.vista.setVisible(true);
      if (!mostra && s.vista.webContents.isFocused()) this.restituisciFuoco();
    }
    this.mandaStato(id);
  }

  private restituisciFuoco(): void {
    const w = this.finestra()?.webContents;
    if (w && !w.isFocused()) w.focus();
  }

  private posizioneNascosta(b: BrowserSessione): { x: number; y: number; width: number; height: number } {
    const f = this.finestra()?.getContentBounds();
    return { x: (f?.width ?? 1) - 1, y: (f?.height ?? 1) - 1, ...b.misura };
  }

  /** La finestra ha cambiato misura: le schede nascoste restano nel loro angolo. */
  riposiziona(): void { for (const id of this.sessioni.keys()) this.aggiornaViste(id); }

  private mandaStato(id: string): void {
    const b = this.sessioni.get(id);
    if (!b) return;
    const a = b.schede.find((s) => s.id === b.attiva)?.vista.webContents;
    const url = (w: WebContents) => (w.getURL() === 'about:blank' ? '' : w.getURL());
    const stato: StatoBrowserDto = {
      schede: b.schede.map((s) => ({ id: s.id, titolo: s.vista.webContents.getTitle(), url: url(s.vista.webContents), caricamento: s.vista.webContents.isLoading() })),
      attiva: b.attiva,
      url: a ? url(a) : '',
      titolo: a?.getTitle() ?? '',
      caricamento: a?.isLoading() ?? false,
      indietro: a?.navigationHistory.canGoBack() ?? false,
      avanti: a?.navigationHistory.canGoForward() ?? false,
      agente: Date.now() < b.agenteFino,
    };
    this.finestra()?.webContents.send(Canali.browserStato, id, stato);
  }

  // ---- dal pannello ----

  limiti(id: string, l: LimitiDto | null): void {
    const b = this.browserDi(id);
    b.limiti = l ? { x: Math.round(l.x), y: Math.round(l.y), width: Math.max(1, Math.round(l.width)), height: Math.max(1, Math.round(l.height)) } : null;
    this.aggiornaViste(id);
  }

  async naviga(id: string, indirizzo: string, idScheda?: number): Promise<string | null> {
    const url = normalizzaIndirizzo(indirizzo);
    if (!url) return `Invalid address: ${indirizzo.slice(0, 200)} (only http and https).`;
    const b = this.browserDi(id);
    const s = (idScheda !== undefined ? b.schede.find((x) => x.id === idScheda) : b.schede.find((x) => x.id === b.attiva)) ?? this.nuovaScheda(id);
    try { await s.vista.webContents.loadURL(url); } catch (e) {
      const m = e instanceof Error ? e.message : String(e);
      // ERR_ABORTED: la pagina ha rediretto o è stata sostituita da un'altra navigazione; non è un errore.
      if (!m.includes('ERR_ABORTED')) return `Could not open ${url}: ${m}`;
    }
    return null;
  }

  comando(id: string, c: ComandoBrowser): void {
    const b = this.browserDi(id);
    const wc = b.schede.find((s) => s.id === b.attiva)?.vista.webContents;
    if (!wc) return;
    if (c === 'indietro' && wc.navigationHistory.canGoBack()) wc.navigationHistory.goBack();
    else if (c === 'avanti' && wc.navigationHistory.canGoForward()) wc.navigationHistory.goForward();
    else if (c === 'ricarica') wc.reload();
    else if (c === 'ferma') wc.stop();
  }

  scheda(id: string, azione: AzioneScheda, idScheda?: number): void {
    if (azione === 'nuova') this.nuovaScheda(id);
    else if (azione === 'attiva' && idScheda !== undefined) this.attiva(id, idScheda);
    else if (azione === 'chiudi' && idScheda !== undefined) this.chiudiScheda(id, idScheda);
  }

  chiudiTutti(): void { for (const id of [...this.sessioni.keys()]) for (const s of [...this.browserDi(id).schede]) this.chiudiScheda(id, s.id); }

  // ---- strumenti per l'agente (stessi nomi e parametri del browser di Claude Desktop) ----

  async esegui(id: string, strumento: string, a: Argomenti): Promise<RispostaBrowser> {
    const b = this.browserDi(id);
    const primaVolta = b.schede.length === 0;
    b.agenteFino = Date.now() + 3000;
    setTimeout(() => this.mandaStato(id), 3100);
    try {
      const r = await this.strumento(id, b, strumento, a);
      // Alla prima pagina il pannello si apre; dopo, se l'utente lo chiude, resta chiuso (come in Claude Desktop).
      if (primaVolta && b.schede.length > 0) this.finestra()?.webContents.send(Canali.browserRichiesta, id);
      return r;
    } finally { this.mandaStato(id); }
  }

  private schedaDi(b: BrowserSessione, a: Argomenti): Scheda | string {
    if (b.schede.length === 0) return 'No tabs open: use navigate or preview_start first.';
    const id = a.tabId === undefined || a.tabId === null ? b.attiva : Number(a.tabId);
    return b.schede.find((s) => s.id === id) ?? `Tab ${String(a.tabId)} not found: use tabs_context to list the open tabs.`;
  }

  private async strumento(id: string, b: BrowserSessione, nome: string, a: Argomenti): Promise<RispostaBrowser> {
    switch (nome) {
      case 'tabs_context': return testo(this.contesto(b));
      case 'tabs_create': { const s = this.nuovaScheda(id); return testo(`Created tab ${s.id} (active).\n\n${this.contesto(b)}`); }
      case 'preview_start': {
        const s = this.nuovaScheda(id);
        const errore = await this.naviga(id, String(a.url ?? ''), s.id);
        if (errore) return { errore };
        await attendi(s.vista.webContents);
        return testo(`Opened tab ${s.id}: ${dove(s)}`);
      }
      case 'tabs_close': {
        const n = Number(a.tabId);
        return this.chiudiScheda(id, n) ? testo(`Closed tab ${n}.\n\n${this.contesto(b)}`) : { errore: `Tab ${String(a.tabId)} not found.` };
      }
    }
    if (nome === 'navigate' && b.schede.length === 0) this.nuovaScheda(id);
    const s = this.schedaDi(b, a);
    if (typeof s === 'string') return { errore: s };
    const wc = s.vista.webContents;
    switch (nome) {
      case 'navigate': {
        const url = String(a.url ?? '');
        if (url === 'back' || url === 'forward') {
          const h = wc.navigationHistory;
          if (url === 'back' ? !h.canGoBack() : !h.canGoForward()) return { errore: `Cannot go ${url}: no page in history.` };
          if (url === 'back') h.goBack(); else h.goForward();
          await pausa(300);
        } else {
          const errore = await this.naviga(id, url, s.id);
          if (errore) return { errore };
        }
        await attendi(wc);
        return testo(`Navigated tab ${s.id}: ${dove(s)}`);
      }
      case 'read_page': {
        const o: OpzioniAlbero = { filtro: a.filter === 'interactive' ? 'interactive' : 'all', profondita: Number(a.depth ?? 15) || 15, massimo: Number(a.max_chars ?? 50_000) || 50_000, ...(a.ref_id ? { ref: String(a.ref_id) } : {}) };
        return testo(await pagina(wc, alberoPagina, o));
      }
      case 'get_page_text': return testo(await pagina(wc, testoPagina, 100_000));
      case 'find': {
        const q = String(a.query ?? '').trim();
        if (!q) return { errore: 'query is required.' };
        return testo(await pagina(wc, alberoPagina, { filtro: 'all', profondita: 99, massimo: 50_000, cerca: q } as OpzioniAlbero & { cerca: string }));
      }
      case 'form_input': {
        const r = await pagina(wc, compila, { ref: String(a.ref ?? ''), valore: a.value });
        return r.startsWith('ERR:') ? { errore: r.slice(4) } : testo(r);
      }
      case 'javascript_tool': return this.javascript(s, String(a.text ?? ''));
      case 'read_console_messages': {
        let m = s.console;
        if (a.onlyErrors === true) m = m.filter((x) => x.livello === 'error');
        if (typeof a.pattern === 'string' && a.pattern) { try { const re = new RegExp(a.pattern, 'i'); m = m.filter((x) => re.test(x.testo)); } catch { return { errore: 'Invalid pattern (regular expression).' }; } }
        const limite = Number(a.limit ?? 100) || 100;
        const righe = m.slice(-limite).map((x) => `[${x.livello}] ${x.testo}${x.dove ? ` (${x.dove})` : ''}`);
        if (a.clear === true) s.console = [];
        return testo(righe.length ? righe.join('\n') : 'No console messages.');
      }
      case 'read_network_requests': {
        let r = [...s.rete.values()];
        if (typeof a.urlPattern === 'string' && a.urlPattern) r = r.filter((x) => x.url.includes(a.urlPattern as string));
        const limite = Number(a.limit ?? 100) || 100;
        const righe = r.slice(-limite).map((x) => `${x.metodo} ${x.stato} ${x.url}${x.tipo ? ` (${x.tipo})` : ''}`);
        if (a.clear === true) s.rete.clear();
        return testo(righe.length ? righe.join('\n') : 'No network requests.');
      }
      case 'resize_window': {
        const w = Number(a.width), h = Number(a.height);
        if (!w || !h) { await cdp(s, 'Emulation.clearDeviceMetricsOverride'); return testo('Viewport reset to the size of the browser pane.'); }
        await cdp(s, 'Emulation.setDeviceMetricsOverride', { width: Math.round(w), height: Math.round(h), deviceScaleFactor: 0, mobile: false });
        return testo(`Viewport set to ${Math.round(w)}x${Math.round(h)} (the page renders at this size inside the pane; width or height 0 resets).`);
      }
      case 'upload_image': return this.carica(b, s, a);
      case 'computer': return this.computer(b, s, a);
      default: return { errore: `Unknown tool: ${nome}` };
    }
  }

  private contesto(b: BrowserSessione): string {
    const righe = b.schede.map((s) => `- tabId ${s.id}${s.id === b.attiva ? ' (active)' : ''}: "${s.vista.webContents.getTitle()}" ${s.vista.webContents.getURL()}`);
    const pannello = b.schede.length === 0 ? 'not open' : b.limiti ? 'displayed' : 'hidden';
    const consiglio = pannello === 'hidden' ? ' (the person can show it again with Ctrl+Shift+B or the globe button above the session in AI Lab)' : '';
    return `${righe.length ? 'Open tabs:\n' + righe.join('\n') : 'No tabs open.'}\n\nBrowser pane: ${pannello}${consiglio}.`;
  }

  private async javascript(s: Scheda, codice: string): Promise<RispostaBrowser> {
    if (!codice.trim()) return { errore: 'text is required: the JavaScript to run.' };
    const r: any = await cdp(s, 'Runtime.evaluate', { expression: codice, awaitPromise: true, returnByValue: true, userGesture: true, replMode: true, timeout: 30_000 });
    if (r.exceptionDetails) return { errore: 'JavaScript error: ' + (r.exceptionDetails.exception?.description ?? r.exceptionDetails.text) };
    const v = r.result;
    const t = v?.value !== undefined ? (typeof v.value === 'string' ? v.value : JSON.stringify(v.value, null, 2)) : v?.description ?? (v?.type === 'undefined' ? 'undefined' : String(v?.type));
    return testo(String(t).length > 30_000 ? String(t).slice(0, 30_000) + '\n[truncated]' : String(t));
  }

  /** Fotografa la finestra della pagina; scala per stare nei limiti e ricorda il fattore per le coordinate. */
  private async schermata(b: BrowserSessione, s: Scheda, regione?: number[]): Promise<RispostaBrowser> {
    const f = await pagina(s.vista.webContents, finestraPagina, undefined);
    const cattura: any = await cdp(s, 'Page.captureScreenshot', { format: 'png' });
    let img = nativeImage.createFromBuffer(Buffer.from(cattura.data, 'base64'));
    if (img.isEmpty()) return { errore: 'Could not capture the page.' };
    const reale = img.getSize().width / f.w; // pixel del dispositivo per pixel CSS
    if (regione) {
      const [x0, y0, x1, y1] = regione.map((n) => n / s.fattore);
      if ([x0, y0, x1, y1].some((n) => !Number.isFinite(n)) || x1! <= x0! || y1! <= y0!) return { errore: 'region must be [x0, y0, x1, y1] with x1 > x0 and y1 > y0, in screenshot coordinates.' };
      img = img.crop({ x: Math.round(x0! * reale), y: Math.round(y0! * reale), width: Math.round((x1! - x0!) * reale), height: Math.round((y1! - y0!) * reale) });
      const { width, height } = img.getSize();
      const k = Math.min(1, LATO_MASSIMO / Math.max(width, height));
      if (k < 1) img = img.resize({ width: Math.round(width * k), height: Math.round(height * k) });
      return { contenuto: [{ type: 'image', data: img.toPNG().toString('base64'), mimeType: 'image/png' }, { type: 'text', text: `Zoomed region [${regione.join(', ')}] at ${img.getSize().width}x${img.getSize().height}.` }] };
    }
    const k = Math.min(1, LATO_MASSIMO / f.w, LATO_MASSIMO / f.h, Math.sqrt(PIXEL_MASSIMI / (f.w * f.h)));
    const larghezza = Math.round(f.w * k), altezza = Math.round(f.h * k);
    img = img.resize({ width: larghezza, height: altezza });
    s.fattore = k;
    const png = img.toPNG();
    const idImmagine = `ss_${b.prossimaImmagine++}`;
    b.immagini.set(idImmagine, png);
    if (b.immagini.size > 20) b.immagini.delete(b.immagini.keys().next().value!);
    return { contenuto: [{ type: 'image', data: png.toString('base64'), mimeType: 'image/png' }, { type: 'text', text: `Screenshot ID: ${idImmagine} (${larghezza}x${altezza}, tab ${s.id}). Coordinates for clicks are in this image's pixels.` }] };
  }

  private async carica(b: BrowserSessione, s: Scheda, a: Argomenti): Promise<RispostaBrowser> {
    const png = b.immagini.get(String(a.imageId ?? ''));
    if (!png) return { errore: `Image ${String(a.imageId)} not found: use the ID of a recent screenshot.` };
    const nome = String(a.filename ?? `${String(a.imageId)}.png`).replace(/[\\/:*?"<>|]/g, '_');
    const cartella = join(app.getPath('temp'), 'ailab-immagini');
    mkdirSync(cartella, { recursive: true });
    const percorso = join(cartella, nome);
    writeFileSync(percorso, png);
    let espressione: string;
    if (a.ref) espressione = `document.querySelector('[data-ailab-ref="${String(a.ref).replace(/[^\w-]/g, '')}"]')`;
    else if (Array.isArray(a.coordinate)) { const [x, y] = (a.coordinate as number[]).map((n) => n / s.fattore); espressione = `(() => { const e = document.elementFromPoint(${x}, ${y}); return e && (e.matches('input[type=file]') ? e : e.querySelector('input[type=file]') || e.closest('label')?.querySelector('input[type=file]')); })()`; }
    else return { errore: 'Give ref (a file input) or coordinate.' };
    const r: any = await cdp(s, 'Runtime.evaluate', { expression: espressione });
    if (!r.result?.objectId) return { errore: 'No file input found at the target.' };
    const tipo: any = await cdp(s, 'Runtime.callFunctionOn', { objectId: r.result.objectId, functionDeclaration: 'function () { return this.tagName + ":" + (this.type || ""); }', returnByValue: true });
    if (tipo.result?.value !== 'INPUT:file') return { errore: 'The target is not a file input (input type=file).' };
    await cdp(s, 'DOM.setFileInputFiles', { files: [percorso], objectId: r.result.objectId });
    return testo(`Uploaded ${nome} to the file input.`);
  }

  private async computer(b: BrowserSessione, s: Scheda, a: Argomenti): Promise<RispostaBrowser> {
    const azione = String(a.action ?? '');
    const wc = s.vista.webContents;
    const mods = modificatori(typeof a.modifiers === 'string' ? a.modifiers : undefined);
    // Punto dell'azione: da ref (portato in vista) o da coordinate della schermata.
    const punto = async (): Promise<{ x: number; y: number } | string> => {
      if (a.ref) { const c = await pagina(wc, centroDi, String(a.ref)); return c ?? `Element ${String(a.ref)} not found: read the page again.`; }
      if (Array.isArray(a.coordinate) && a.coordinate.length === 2) return { x: Number(a.coordinate[0]) / s.fattore, y: Number(a.coordinate[1]) / s.fattore };
      return 'Give coordinate [x, y] or ref.';
    };
    const mouse = (type: string, p: { x: number; y: number }, extra: Record<string, unknown> = {}) => cdp(s, 'Input.dispatchMouseEvent', { type, x: p.x, y: p.y, modifiers: mods, ...extra });
    const clic = async (button: 'left' | 'right', volte: number) => {
      const p = await punto();
      if (typeof p === 'string') return { errore: p };
      await mouse('mouseMoved', p);
      for (let n = 1; n <= volte; n++) {
        await mouse('mousePressed', p, { button, clickCount: n, buttons: button === 'left' ? 1 : 2 });
        await mouse('mouseReleased', p, { button, clickCount: n, buttons: 0 });
      }
      await dopo(wc);
      return testo(`${({ 1: 'Clicked', 2: 'Double-clicked', 3: 'Triple-clicked' } as Record<number, string>)[volte]}${button === 'right' ? ' (right button)' : ''} at (${Math.round(p.x * s.fattore)}, ${Math.round(p.y * s.fattore)}).`);
    };
    switch (azione) {
      case 'screenshot': return this.schermata(b, s);
      case 'zoom': return Array.isArray(a.region) && a.region.length === 4 ? this.schermata(b, s, (a.region as unknown[]).map(Number)) : { errore: 'region [x0, y0, x1, y1] is required.' };
      case 'left_click': return clic('left', 1);
      case 'right_click': return clic('right', 1);
      case 'double_click': return clic('left', 2);
      case 'triple_click': return clic('left', 3);
      case 'hover': {
        const p = await punto();
        if (typeof p === 'string') return { errore: p };
        await mouse('mouseMoved', p);
        return testo(`Hovered at (${Math.round(p.x * s.fattore)}, ${Math.round(p.y * s.fattore)}).`);
      }
      case 'left_click_drag': {
        const da = Array.isArray(a.start_coordinate) ? { x: Number(a.start_coordinate[0]) / s.fattore, y: Number(a.start_coordinate[1]) / s.fattore } : null;
        const p = await punto();
        if (!da || typeof p === 'string') return { errore: 'start_coordinate and coordinate are required.' };
        await mouse('mouseMoved', da);
        await mouse('mousePressed', da, { button: 'left', clickCount: 1, buttons: 1 });
        for (let i = 1; i <= 10; i++) await mouse('mouseMoved', { x: da.x + ((p.x - da.x) * i) / 10, y: da.y + ((p.y - da.y) * i) / 10 }, { button: 'left', buttons: 1 });
        await mouse('mouseReleased', p, { button: 'left', clickCount: 1, buttons: 0 });
        await dopo(wc);
        return testo('Dragged.');
      }
      case 'type': {
        const t = String(a.text ?? '');
        await cdp(s, 'Input.insertText', { text: t });
        await dopo(wc);
        return testo(`Typed ${JSON.stringify(t).slice(0, 200)}.`);
      }
      case 'key': {
        const seq = sequenza(String(a.text ?? ''));
        if ('errore' in seq) return { errore: `Unknown key: ${seq.errore}` };
        const volte = Math.max(1, Math.min(100, Number(a.repeat ?? 1) || 1));
        for (let n = 0; n < volte; n++) for (const t of seq.tasti) await premi(s, t);
        await dopo(wc);
        return testo(`Pressed ${String(a.text)}${volte > 1 ? ` ${volte} times` : ''}.`);
      }
      case 'scroll': {
        const quanto = Math.max(1, Math.min(50, Number(a.scroll_amount ?? 3) || 3)) * 100;
        const verso = String(a.scroll_direction ?? 'down');
        const delta = { up: [0, -quanto], down: [0, quanto], left: [-quanto, 0], right: [quanto, 0] }[verso as 'up'];
        if (!delta) return { errore: 'scroll_direction must be up, down, left or right.' };
        let p = await punto();
        if (typeof p === 'string') { const f = await pagina(wc, finestraPagina, undefined); p = { x: f.w / 2, y: f.h / 2 }; }
        await mouse('mouseWheel', p, { deltaX: delta[0], deltaY: delta[1] });
        await pausa(250);
        return testo(`Scrolled ${verso} by ${quanto / 100}.`);
      }
      case 'scroll_to': {
        if (!a.ref) return { errore: 'ref is required.' };
        const c = await pagina(wc, centroDi, String(a.ref));
        return c ? testo(`Scrolled ${String(a.ref)} into view.`) : { errore: `Element ${String(a.ref)} not found: read the page again.` };
      }
      case 'wait': {
        const sec = Math.max(0, Math.min(30, Number(a.duration ?? 1) || 1));
        await pausa(sec * 1000);
        return testo(`Waited ${sec} s.`);
      }
      default: return { errore: `Unknown action: ${azione}` };
    }
  }
}

/** Esegue una funzione di ScriptPagina nella pagina, nel mondo isolato. */
async function pagina<A, R>(wc: WebContents, fn: (a: A) => R, arg: A): Promise<R> {
  return (await wc.executeJavaScriptInIsolatedWorld(MONDO, [{ code: `(${fn.toString()})(${JSON.stringify(arg ?? null)})` }])) as R;
}

function cdp(s: Scheda, metodo: string, parametri?: Record<string, unknown>): Promise<unknown> {
  const d = s.vista.webContents.debugger;
  if (!d.isAttached()) { try { d.attach('1.3'); } catch { /* già collegato da altri */ } }
  return d.sendCommand(metodo, parametri);
}

async function premi(s: Scheda, t: Tasto): Promise<void> {
  const base = { key: t.key, code: t.code, windowsVirtualKeyCode: t.windowsVirtualKeyCode, nativeVirtualKeyCode: t.windowsVirtualKeyCode, modifiers: t.modifiers };
  await cdp(s, 'Input.dispatchKeyEvent', t.text ? { type: 'keyDown', text: t.text, unmodifiedText: t.text, ...base } : { type: 'rawKeyDown', ...base });
  await cdp(s, 'Input.dispatchKeyEvent', { type: 'keyUp', ...base });
}

const dove = (s: Scheda) => `"${s.vista.webContents.getTitle() || '(untitled)'}" ${s.vista.webContents.getURL()}`;

/** Dopo un'azione: un attimo per le reazioni della pagina, e la fine del caricamento se è partito. */
async function dopo(wc: WebContents): Promise<void> { await pausa(250); await attendi(wc); }

/** Attende la fine del caricamento (al massimo 15 s). */
function attendi(wc: WebContents, ms = 15000): Promise<void> {
  return new Promise((ok) => {
    if (!wc.isLoading()) { setTimeout(ok, 100); return; }
    const t = setTimeout(ok, ms);
    wc.once('did-stop-loading', () => { clearTimeout(t); setTimeout(ok, 150); });
  });
}
