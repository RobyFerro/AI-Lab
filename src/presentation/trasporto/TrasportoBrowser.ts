import { ipcMain } from 'electron';
import { Canali, type AzioneScheda, type ComandoBrowser, type LimitiDto } from '../contracts/api';
import type { BrowserSessioni } from '../browser/BrowserSessioni';

const COMANDI: readonly ComandoBrowser[] = ['indietro', 'avanti', 'ricarica', 'ferma', 'ferma-agente', 'restituisci'];
const numero = (n: unknown): boolean => typeof n === 'number' && Number.isFinite(n);
const limitiValidi = (l: unknown): LimitiDto | null => {
  if (!l || typeof l !== 'object') return null;
  const { x, y, width, height, cornice } = l as Record<string, unknown>;
  if (![x, y, width, height].every(numero)) return null;
  const c = cornice && typeof cornice === 'object' ? cornice as Record<string, unknown> : null;
  return {
    x: x as number, y: y as number, width: width as number, height: height as number,
    ...(c && numero(c.larghezza) && numero(c.altezza) ? { cornice: { larghezza: c.larghezza as number, altezza: c.altezza as number } } : {}),
  };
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
