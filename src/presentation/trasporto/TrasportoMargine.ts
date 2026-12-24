import { ipcMain, type BrowserWindow } from 'electron';
import type { IMargine } from '../../application/Sessioni/IMargine';
import { Canali } from '../contracts/api';

/** Le chat a margine vanno e vengono direttamente, come la chat. Ogni cambiamento arriva a tutte le finestre: una sessione può passare dall'una all'altra. */
export function registraTrasportoMargine(margine: IMargine, finestre: () => BrowserWindow[]): void {
  ipcMain.handle(Canali.margineElenco, (_e, id: unknown) => margine.elenco(String(id)));
  ipcMain.handle(Canali.margineChiedi, (_e, id: unknown, idChat: unknown, domanda: unknown) => margine.chiedi(String(id), typeof idChat === 'string' ? idChat : null, typeof domanda === 'string' ? domanda : ''));
  ipcMain.on(Canali.margineRiprova, (_e, id: unknown, idChat: unknown, idDomanda: unknown) => margine.riprova(String(id), String(idChat), String(idDomanda)));
  ipcMain.on(Canali.margineTogliDomanda, (_e, id: unknown, idChat: unknown, idDomanda: unknown) => margine.togliDomanda(String(id), String(idChat), String(idDomanda)));
  ipcMain.on(Canali.margineRinomina, (_e, id: unknown, idChat: unknown, titolo: unknown) => margine.rinomina(String(id), String(idChat), typeof titolo === 'string' ? titolo : ''));
  ipcMain.on(Canali.margineElimina, (_e, id: unknown, idChat: unknown) => margine.elimina(String(id), String(idChat)));
  ipcMain.on(Canali.margineLetta, (_e, id: unknown, idChat: unknown) => margine.letta(String(id), String(idChat)));
  margine.suCambio((idSessione, idChat, chat) => { for (const f of finestre()) if (!f.isDestroyed()) f.webContents.send(Canali.margineCambio, idSessione, idChat, chat); });
}
