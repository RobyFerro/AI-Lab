import { ipcMain, type BrowserWindow } from 'electron';
import type { ITerminali } from '../../application/Sessioni/IAvviatoreAgenti';
import { Canali } from '../contracts/api';

/** I byte del terminale vanno e vengono direttamente fra il pseudo-terminale e la finestra. */
/** finestraDi: la finestra che mostra la sessione (una sola: due terminali sullo stesso processo litigherebbero sulle misure). */
export function registraTrasportoTerminale(terminali: ITerminali, finestraDi: (idSessione: string) => BrowserWindow | null): void {
  ipcMain.on(Canali.terminaleScrivi, (_e, id: string, dati: string) => terminali.scrivi(String(id), String(dati)));
  ipcMain.on(Canali.terminaleDimensiona, (_e, id: string, c: number, r: number) => terminali.dimensiona(String(id), Number(c), Number(r)));
  ipcMain.handle(Canali.terminaleStorico, (_e, id: string) => terminali.storico(String(id)));
  terminali.suDati((id, dati) => {
    const f = finestraDi(id);
    if (f && !f.isDestroyed()) f.webContents.send(Canali.terminaleDati, id, dati);
  });
}
