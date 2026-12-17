import { ipcMain, type BrowserWindow } from 'electron';
import type { ITerminali } from '../../application/Sessioni/IAvviatoreAgenti';
import { Canali } from '../contracts/api';

/** I byte del terminale vanno e vengono direttamente fra il pseudo-terminale e la finestra. */
export function registraTrasportoTerminale(terminali: ITerminali, finestra: () => BrowserWindow | null): void {
  ipcMain.on(Canali.terminaleScrivi, (_e, id: string, dati: string) => terminali.scrivi(String(id), String(dati)));
  ipcMain.on(Canali.terminaleDimensiona, (_e, id: string, c: number, r: number) => terminali.dimensiona(String(id), Number(c), Number(r)));
  ipcMain.handle(Canali.terminaleStorico, (_e, id: string) => terminali.storico(String(id)));
  terminali.suDati((id, dati) => {
    const f = finestra();
    if (f && !f.isDestroyed()) f.webContents.send(Canali.terminaleDati, id, dati);
  });
}
