import { ipcMain } from 'electron';
import { Canali, type AzioneScheda, type ComandoBrowser, type LimitiDto } from '../contracts/api';
import type { BrowserSessioni } from '../browser/BrowserSessioni';

const COMANDI: readonly ComandoBrowser[] = ['indietro', 'avanti', 'ricarica', 'ferma', 'ferma-agente', 'restituisci'];
const limitiValidi = (l: unknown): LimitiDto | null => {
  if (!l || typeof l !== 'object') return null;
  const { x, y, width, height } = l as Record<string, unknown>;
  return [x, y, width, height].every((n) => typeof n === 'number' && Number.isFinite(n)) ? { x: x as number, y: y as number, width: width as number, height: height as number } : null;
};

/** Il pannello del browser nel renderer: dove disegnarlo e i comandi della sua barra. Non sono casi d'uso: non toccano dati. */
export function registraTrasportoBrowser(browser: BrowserSessioni): void {
  ipcMain.on(Canali.browserLimiti, (_e, id: unknown, l: unknown) => browser.limiti(String(id), limitiValidi(l)));
  ipcMain.on(Canali.browserNaviga, (_e, id: unknown, indirizzo: unknown) => void browser.naviga(String(id), String(indirizzo)));
  ipcMain.on(Canali.browserScheda, (_e, id: unknown, azione: unknown, idScheda: unknown) => {
    if (['nuova', 'attiva', 'chiudi'].includes(azione as string)) browser.scheda(String(id), azione as AzioneScheda, typeof idScheda === 'number' ? idScheda : undefined);
  });
  ipcMain.on(Canali.browserConferma, (_e, id: unknown, idConferma: unknown, si: unknown) => {
    if (typeof idConferma === 'number') browser.rispondi(String(id), idConferma, si === true);
  });
  ipcMain.on(Canali.browserComando, (_e, id: unknown, c: unknown) => { if (COMANDI.includes(c as ComandoBrowser)) browser.comando(String(id), c as ComandoBrowser); });
}
