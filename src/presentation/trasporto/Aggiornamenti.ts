import { app, BrowserWindow, ipcMain } from 'electron';
import electronUpdater from 'electron-updater';
import { Canali, type StatoAggiornamentoDto } from '../contracts/api';

/** Ogni quanto si guarda se è uscita una versione nuova, oltre che all'avvio. */
const OGNI_MS = 4 * 3600 * 1000;
/** All'avvio si aspetta un poco: prima si aprono finestra e sessioni. */
const ATTESA_AVVIO_MS = 20_000;

/**
 * L'aggiornamento di AI Lab dalle release GitHub (latest.yml accanto all'installer). Si controlla all'avvio e ogni quattro ore;
 * una versione nuova si scarica da sola, e si installa quando si chiude AI Lab, o subito se lo si chiede (chiude le sessioni).
 * Nella build di sviluppo non c'è nulla da aggiornare: lo stato dice «non disponibile». Così anche con ADE_SENZA_AGGIORNAMENTI=1,
 * per le prove sul pacchetto: chiudere AI Lab con un aggiornamento pronto lo installerebbe.
 */
export function registraAggiornamenti(finestra: () => BrowserWindow | null, permettiChiusura: () => void): void {
  const attivo = app.isPackaged && process.env['ADE_SENZA_AGGIORNAMENTI'] !== '1';
  let stato: StatoAggiornamentoDto = attivo ? { fase: 'nessuno', versione: '', percento: 0, errore: '' } : { fase: 'non-disponibile', versione: '', percento: 0, errore: '' };
  const annuncia = (s: Partial<StatoAggiornamentoDto>) => {
    stato = { ...stato, ...s };
    const f = finestra();
    if (f && !f.isDestroyed()) f.webContents.send(Canali.aggiornamentiStato, stato);
  };
  ipcMain.handle(Canali.aggiornamentiLeggi, () => stato);
  if (!attivo) {
    ipcMain.handle(Canali.aggiornamentiControlla, () => stato);
    ipcMain.on(Canali.aggiornamentiInstalla, () => undefined);
    return;
  }

  const { autoUpdater } = electronUpdater;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.allowPrerelease = false;
  autoUpdater.logger = null;
  autoUpdater.on('checking-for-update', () => { if (stato.fase !== 'scarico' && stato.fase !== 'pronto') annuncia({ fase: 'controllo', errore: '' }); });
  autoUpdater.on('update-not-available', () => annuncia({ fase: 'aggiornato', errore: '' }));
  autoUpdater.on('update-available', (i) => annuncia({ fase: 'scarico', versione: i.version, percento: 0, errore: '' }));
  autoUpdater.on('download-progress', (p) => annuncia({ fase: 'scarico', percento: Math.max(0, Math.min(100, Math.round(p.percent))) }));
  autoUpdater.on('update-downloaded', (i) => annuncia({ fase: 'pronto', versione: i.version, percento: 100, errore: '' }));
  // Un errore (rete assente, release senza latest.yml) non ferma nulla: si riprova al prossimo giro.
  autoUpdater.on('error', (e) => { if (stato.fase !== 'pronto') annuncia({ fase: 'errore', errore: (String(e?.message ?? e).split('\n')[0] ?? '').slice(0, 300) }); });

  const controlla = async () => {
    if (stato.fase === 'scarico' || stato.fase === 'pronto') return stato;
    try { await autoUpdater.checkForUpdates(); } catch { /* lo dice l'evento error */ }
    return stato;
  };
  ipcMain.handle(Canali.aggiornamentiControlla, () => controlla());
  // Installare adesso chiude AI Lab (e le sessioni): la conferma l'ha già data l'utente nella finestra.
  ipcMain.on(Canali.aggiornamentiInstalla, () => {
    if (stato.fase !== 'pronto') return;
    permettiChiusura();
    autoUpdater.quitAndInstall(true, true);
  });
  setTimeout(() => void controlla(), ATTESA_AVVIO_MS);
  setInterval(() => void controlla(), OGNI_MS);
}
