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
import { registraIngressiPreferenze } from './ingressi/PreferenzeIngressi';
import { registraIngressiAmbiente } from './ingressi/AmbienteIngressi';
import { Canali } from './contracts/api';
import { registraTrasportoTerminale } from './trasporto/TrasportoTerminale';
import { registraTrasportoBrowser } from './trasporto/TrasportoBrowser';
import { registraTrasportoChat } from './trasporto/TrasportoChat';
import { registraAggiornamenti } from './trasporto/Aggiornamenti';
import { BrowserSessioni } from './browser/BrowserSessioni';
import { PreferenzeQuery } from '../application/Preferenze/Queries/Preferenze/PreferenzeQuery';
import type { Preferenze } from '../application/Preferenze/PreferenzeCorrenti';
import type { Result } from '../application/Common/Results/Result';
import { linguaCorrente, preferenzeDto } from './lingua/i18n';

// Composition root: l'unico punto che conosce tutti gli strati.

// I dati restano in %APPDATA%\ade anche col nome AI Lab: il nome del prodotto non deve spostare progetti e sessioni.
// Con --user-data-dir (prove isolate) vale quella cartella.
if (!app.commandLine.hasSwitch('user-data-dir')) app.setPath('userData', join(app.getPath('appData'), 'ade'));
let finestra: BrowserWindow | null = null;
/** Diventa vero quando l'utente ha confermato di fermare le sessioni, o quando non ce n'erano. */
let chiusuraConfermata = false;
/** File con modifiche non salvate nell'editor (lo dice l'interfaccia): anche loro fanno chiedere conferma. */
let fileNonSalvati = 0;

function creaFinestra(): BrowserWindow {
  const f = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 600,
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
  f.webContents.setWindowOpenHandler(({ url }) => { void shell.openExternal(url); return { action: 'deny' }; });
  if (process.env.ELECTRON_RENDERER_URL) void f.loadURL(process.env.ELECTRON_RENDERER_URL);
  else void f.loadFile(join(import.meta.dirname, '../renderer/index.html'));
  return f;
}

app.whenReady().then(async () => {
  const infra = registraInfrastruttura({
    cartellaDati: process.env.ADE_DATI ?? app.getPath('userData'),
    cartellaTemporanea: join(app.getPath('temp'), 'ade'),
  });
  const porte: Porte = { ...infra.porte, avvisiInterfaccia: new AvvisiFinestra(() => finestra) };
  const mediator = creaMediator(porte);

  infra.eventiAgenti.suEvento((id, evento) => { void mediator.invia(new RegistraEventoAgenteCommand(id, evento)); });
  // Ciò che cambia in chat e deve valere al prossimo avvio: la conversazione dopo /clear, il modello scelto.
  infra.chat.suSessione((id, cambio) => { void mediator.invia(new AllineaSessioneCommand(id, cambio)); });
  // Le immagini allegate in chat si mostrano in piccolo: le legge Electron, non l'infrastruttura.
  infra.chat.usaMiniatura(miniaturaImmagine);
  await infra.canaleHook.avvia();
  const browser = new BrowserSessioni(() => finestra, infra.pilota);
  infra.canaleBrowser.gestore = (id, strumento, argomenti, abbandono) => browser.esegui(id, strumento, argomenti, abbandono);
  await infra.canaleBrowser.avvia();
  await mediator.invia(new RiapriSessioniCommand());
  const preferenze = await mediator.invia<Result<Preferenze>>(new PreferenzeQuery());
  if (preferenze.ok) preferenzeDto(preferenze.value);

  registraIngressiProgetti(mediator);
  registraIngressiSessioni(mediator);
  registraIngressiSistema(() => { chiusuraConfermata = true; }, (n) => { fileNonSalvati = n; });
  registraIngressiVersioni(mediator);
  registraIngressiConsumi(mediator);
  registraIngressiHarness(mediator);
  registraIngressiFile(mediator);
  registraIngressiPreferenze(mediator);
  registraIngressiAmbiente(mediator);
  registraTrasportoTerminale(infra.terminali, () => finestra);
  registraTrasportoBrowser(browser);
  // Lo storico di una sessione ferma si rilegge dal registro della sua conversazione, se è già partita.
  registraTrasportoChat(infra.chat, () => finestra, (id) => {
    const d = porte.repositorySessioni.trova(id)?.istantanea;
    return d && d.agente === 'claude' && d.giaAvviata ? { cartella: d.cartella, idConversazione: d.idConversazione } : undefined;
  });

  finestra = creaFinestra();
  registraAggiornamenti(() => finestra, () => { chiusuraConfermata = true; });
  finestra.on('resize', () => browser.riposiziona());
  // Tornando sulla finestra si rilegge Git da capo: copre gli eventi del disco che la sorveglianza può aver perso.
  finestra.on('focus', dimenticaLettureGit);
  // Le sessioni muoiono con l'app: se ce ne sono aperte, la chiusura passa da una conferma (anche con Alt+F4).
  finestra.on('close', (e) => {
    if (chiusuraConfermata) return;
    e.preventDefault();
    // Chi è vivo lo sa il gestore dei processi, non i nomi degli stati.
    if (infra.terminali.quantiVivi() === 0 && fileNonSalvati === 0) { chiusuraConfermata = true; finestra?.close(); }
    else finestra?.webContents.send(Canali.finestraChiusuraRichiesta);
  });
  finestra.on('closed', () => { finestra = null; });
  // will-quit: dopo la chiusura delle finestre, quindi dopo l'eventuale conferma; before-quit verrebbe prima.
  let chiuso = false;
  app.on('will-quit', () => { if (!chiuso) { chiuso = true; infra.chiudi(); } });
});

// Le sessioni muoiono con l'app (decisione di prodotto): chiusa la finestra, si esce.
app.on('window-all-closed', () => app.quit());
