import { join } from 'node:path';
import { app, BrowserWindow, shell } from 'electron';
import { creaMediator } from '../application/ApplicationRegistration';
import type { Porte } from '../application/Porte';
import { RegistraEventoAgenteCommand } from '../application/Sessioni/Commands/RegistraEventoAgente/RegistraEventoAgenteCommand';
import { AllineaSessioneCommand } from '../application/Sessioni/Commands/AllineaSessione/AllineaSessioneCommand';
import { miniaturaImmagine } from './trasporto/MiniaturaImmagine';
import { RiapriSessioniCommand } from '../application/Sessioni/Commands/RiapriSessioni/RiapriSessioniCommand';
import { registraInfrastruttura } from '../infrastructure/InfrastructureRegistration';
import { dimenticaLettureGit } from '../infrastructure/Versioni/LettoreGitCli';
import { AvvisiFinestra } from './avvisi/AvvisiFinestra';
import { registraIngressiProgetti } from './ingressi/ProgettiIngressi';
import { registraIngressiSessioni } from './ingressi/SessioniIngressi';
import { registraIngressiSistema } from './ingressi/SistemaIngressi';
import { registraIngressiVersioni } from './ingressi/VersioniIngressi';
import { registraIngressiConsumi } from './ingressi/ConsumiIngressi';
import { registraIngressiHarness } from './ingressi/HarnessIngressi';
import { registraIngressiFile } from './ingressi/FileIngressi';
import { registraIngressiNote } from './ingressi/NoteIngressi';
import { registraIngressiPreferenze } from './ingressi/PreferenzeIngressi';
import { registraIngressiAmbiente } from './ingressi/AmbienteIngressi';
import { Canali } from './contracts/api';
import { registraTrasportoTerminale } from './trasporto/TrasportoTerminale';
import { registraTrasportoBrowser } from './trasporto/TrasportoBrowser';
import { registraTrasportoChat } from './trasporto/TrasportoChat';
import { registraTrasportoMargine } from './trasporto/TrasportoMargine';
import { registraAggiornamenti } from './trasporto/Aggiornamenti';
import { HostEstensioni } from './trasporto/HostEstensioni';
import { registraTrasportoEstensioni } from './trasporto/TrasportoEstensioni';
import { registraIngressiEstensioni } from './ingressi/EstensioniIngressi';
import { RiavviaEstensioniCommand } from '../application/Estensioni/Commands/RiavviaEstensioni/RiavviaEstensioniCommand';
import { BrowserSessioni } from './browser/BrowserSessioni';
import { PreferenzeQuery } from '../application/Preferenze/Queries/Preferenze/PreferenzeQuery';
import type { Preferenze } from '../application/Preferenze/PreferenzeCorrenti';
import type { Result } from '../application/Common/Results/Result';
import { linguaCorrente, preferenzeDto } from './lingua/i18n';
import { Finestre } from './finestre/Finestre';

// Composition root: l'unico punto che conosce tutti gli strati.

// I dati restano in %APPDATA%\ade anche col nome AI Lab: il nome del prodotto non deve spostare progetti e sessioni.
// Con --user-data-dir (prove isolate) vale quella cartella.
if (!app.commandLine.hasSwitch('user-data-dir')) app.setPath('userData', join(app.getPath('appData'), 'ade'));
const finestre = new Finestre();
/** Diventa vero quando l'utente ha confermato di fermare le sessioni, o quando non ce n'erano: da lì AI Lab si chiude tutto. */
let chiusuraConfermata = false;
/** Finestre staccate la cui chiusura è già stata confermata (avevano file non salvati). */
const staccateConfermate = new WeakSet<BrowserWindow>();

/** La finestra principale, o (con idSessione) una finestra con quella sessione sola: stessa interfaccia, in modalità «una sessione». */
function creaFinestra(idSessione?: string): BrowserWindow {
  const f = new BrowserWindow({
    width: idSessione ? 1100 : 1440,
    height: idSessione ? 800 : 900,
    minWidth: idSessione ? 640 : 960,
    minHeight: idSessione ? 480 : 600,
    backgroundColor: '#1e1f22',
    title: 'AI Lab',
    // Barra del titolo disegnata da AI Lab (come il prototipo): comandi della finestra via IPC.
    frame: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/preload.mjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      // La lingua arriva al preload già all'apertura: niente testi nella lingua sbagliata prima delle preferenze.
      additionalArguments: [`--ailab-lingua=${linguaCorrente()}`],
    },
  });
  const avvisaMassimizzata = () => f.webContents.send(Canali.finestraMassimizzata, f.isMaximized());
  f.on('maximize', avvisaMassimizzata);
  f.on('unmaximize', avvisaMassimizzata);
  // Fuori da AI Lab vanno solo indirizzi web e di posta: i link vengono anche da testi che AI Lab non controlla (uscite dei comandi, pagine).
  f.webContents.setWindowOpenHandler(({ url }) => { if (/^(https?:|mailto:)/i.test(url)) void shell.openExternal(url); return { action: 'deny' }; });
  // La finestra non lascia mai l'interfaccia di AI Lab: un link seguito per sbaglio (da una nota, da un testo) non la sostituisce.
  f.webContents.on('will-navigate', (e, url) => { if (url !== f.webContents.getURL()) e.preventDefault(); });
  if (process.env.ELECTRON_RENDERER_URL) void f.loadURL(process.env.ELECTRON_RENDERER_URL + (idSessione ? `?sessione=${encodeURIComponent(idSessione)}` : ''));
  else void f.loadFile(join(import.meta.dirname, '../renderer/index.html'), idSessione ? { query: { sessione: idSessione } } : undefined);
  return f;
}

app.whenReady().then(async () => {
  const cartellaDati = process.env.ADE_DATI ?? app.getPath('userData');
  const infra = registraInfrastruttura({
    cartellaDati,
    cartellaTemporanea: join(app.getPath('temp'), 'ade'),
  });
  // Il codice delle estensioni gira in un processo a parte; ADE_SENZA_ESTENSIONI=1 avvia AI Lab senza (prove, recupero).
  const hostEstensioni = new HostEstensioni({
    spento: process.env['ADE_SENZA_ESTENSIONI'] === '1',
    versioneApp: app.getVersion(),
    script: join(import.meta.dirname, 'hostEstensioni.js'),
    cartellaDati: join(cartellaDati, 'estensioni-dati'),
    finestra: () => finestre.principale,
  });
  const porte: Porte = { ...infra.porte, avvisiInterfaccia: new AvvisiFinestra(finestre), hostEstensioni };
  const mediator = creaMediator(porte);

  infra.eventiAgenti.suEvento((id, evento) => { void mediator.invia(new RegistraEventoAgenteCommand(id, evento)); });
  // Ciò che cambia in chat e deve valere al prossimo avvio: la conversazione dopo /clear, il modello scelto.
  infra.chat.suSessione((id, cambio) => { void mediator.invia(new AllineaSessioneCommand(id, cambio)); });
  // Le immagini allegate in chat si mostrano in piccolo: le legge Electron, non l'infrastruttura.
  infra.chat.usaMiniatura(miniaturaImmagine);
  await infra.canaleHook.avvia();
  // Il browser della sessione vive nella finestra principale: quando deve farsi vedere, una sessione staccata ci torna.
  const browser = new BrowserSessioni(() => finestre.principale, infra.pilota, (id) => riporta(id));

  /** Stacca una sessione in una finestra sua; se lo è già, porta davanti quella finestra. */
  function stacca(id: string): void {
    const gia = finestre.staccata(id);
    if (gia) { if (gia.isMinimized()) gia.restore(); gia.focus(); return; }
    if (chiusuraConfermata || !finestre.principale) return;
    if (!porte.repositorySessioni.trova(id)) { finestre.invia(finestre.principale, Canali.finestraSessioneTornata, id); return; }
    const f = creaFinestra(id);
    const idPagina = f.webContents.id;
    finestre.registra(id, f);
    f.on('focus', dimenticaLettureGit);
    // Chiuderla non ferma nulla: la sessione torna fra le schede della principale. Si chiede solo se ha file non salvati.
    f.on('close', (e) => {
      if (chiusuraConfermata || staccateConfermate.has(f) || finestre.nonSalvatiDi(f) === 0) return;
      e.preventDefault();
      f.webContents.send(Canali.finestraChiusuraRichiesta, 0, 0);
    });
    // Solo a finestra distrutta la principale rimonta la sessione: mai due terminali sullo stesso processo.
    f.on('closed', () => {
      finestre.togli(id);
      finestre.dimenticaNonSalvati(idPagina);
      if (!chiusuraConfermata) finestre.invia(finestre.principale, Canali.finestraSessioneTornata, id);
    });
  }
  function riporta(id: string): void {
    const f = finestre.staccata(id);
    if (f) f.close();
    else finestre.invia(finestre.principale, Canali.finestraSessioneTornata, id);
  }
  infra.canaleBrowser.gestore = (id, strumento, argomenti, abbandono) => browser.esegui(id, strumento, argomenti, abbandono);
  await infra.canaleBrowser.avvia();
  await mediator.invia(new RiapriSessioniCommand());
  const preferenze = await mediator.invia<Result<Preferenze>>(new PreferenzeQuery());
  if (preferenze.ok) preferenzeDto(preferenze.value);

  registraIngressiProgetti(mediator);
  registraIngressiSessioni(mediator);
  registraIngressiSistema(
    (f) => { if (f === finestre.principale) chiusuraConfermata = true; else staccateConfermate.add(f); },
    (idMittente, n) => finestre.impostaNonSalvati(idMittente, n),
    { stacca, riporta },
  );
  registraIngressiVersioni(mediator);
  registraIngressiConsumi(mediator);
  registraIngressiHarness(mediator);
  registraIngressiFile(mediator);
  registraIngressiNote(mediator);
  registraIngressiPreferenze(mediator);
  registraIngressiAmbiente(mediator);
  registraIngressiEstensioni(mediator);
  registraTrasportoEstensioni(hostEstensioni);
  registraTrasportoTerminale(infra.terminali, (id) => finestre.di(id));
  registraTrasportoBrowser(browser);
  // Lo storico di una sessione ferma si rilegge dal registro della sua conversazione, se è già partita.
  registraTrasportoChat(infra.chat, (id, solo) => (solo ? [finestre.di(id)].filter((f): f is BrowserWindow => f !== null) : finestre.tutte()), (id) => {
    const d = porte.repositorySessioni.trova(id)?.istantanea;
    return d && d.agente === 'claude' && d.giaAvviata ? { cartella: d.cartella, idConversazione: d.idConversazione } : undefined;
  });

  registraTrasportoMargine(porte.margine, () => finestre.tutte());

  const finestra = creaFinestra();
  finestre.principale = finestra;
  registraAggiornamenti(() => finestre.principale, () => { chiusuraConfermata = true; });
  // Le estensioni partono ad avvio finito (onStartupFinished), quando la finestra può già mostrare voci e domande.
  finestra.webContents.once('did-finish-load', () => { void mediator.invia(new RiavviaEstensioniCommand()); });
  finestra.on('resize', () => browser.riposiziona());
  // Tornando sulla finestra si rilegge Git da capo: copre gli eventi del disco che la sorveglianza può aver perso.
  finestra.on('focus', dimenticaLettureGit);
  // Le sessioni muoiono con l'app: se ce ne sono aperte, la chiusura passa da una conferma (anche con Alt+F4).
  // Chiudere la principale chiude anche le finestre staccate: le loro schede restano ricordate nella principale.
  finestra.on('close', (e) => {
    if (chiusuraConfermata) { for (const s of finestre.secondarie()) s.destroy(); return; }
    e.preventDefault();
    // Chi è vivo lo sa il gestore dei processi, non i nomi degli stati; i file non salvati si contano in tutte le finestre.
    if (infra.terminali.quantiVivi() === 0 && finestre.totaleNonSalvati() === 0) { chiusuraConfermata = true; finestra.close(); }
    else finestra.webContents.send(Canali.finestraChiusuraRichiesta, finestre.totaleNonSalvati() - finestre.nonSalvatiDi(finestra), infra.terminali.quantiVivi());
  });
  finestra.on('closed', () => { finestre.principale = null; });
  // will-quit: dopo la chiusura delle finestre, quindi dopo l'eventuale conferma; before-quit verrebbe prima.
  // Prima si dà alle estensioni un attimo per chiudersi (deactivate), poi si esce davvero.
  let estensioniChiuse = false;
  let chiuso = false;
  app.on('will-quit', (e) => {
    if (!estensioniChiuse) { estensioniChiuse = true; e.preventDefault(); void hostEstensioni.chiudi().finally(() => app.quit()); return; }
    if (!chiuso) { chiuso = true; infra.chiudi(); }
  });
});

// Le sessioni muoiono con l'app (decisione di prodotto): chiusa la finestra, si esce.
app.on('window-all-closed', () => app.quit());
