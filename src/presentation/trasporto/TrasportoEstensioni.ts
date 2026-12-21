import { ipcMain } from 'electron';
import { Canali, type EsitoComandoEstensioneDto } from '../contracts/api';
import type { HostEstensioni } from './HostEstensioni';

const COMANDO = /^[A-Za-z0-9][\w.-]{0,99}$/;

/** Ciò che passa fra la finestra e il processo delle estensioni mentre lavorano: voci, domande, comandi. */
export function registraTrasportoEstensioni(host: HostEstensioni): void {
  ipcMain.handle(Canali.estensioniStato, () => host.stato());
  ipcMain.handle(Canali.estensioniEsegui, async (_e, comando: unknown): Promise<EsitoComandoEstensioneDto> => {
    if (typeof comando !== 'string' || !COMANDO.test(comando)) return { ok: false, errore: String(comando).slice(0, 100) };
    const r = await host.esegui(comando, []);
    return r.ok ? { ok: true } : { ok: false, errore: r.errore ?? '' };
  });
  ipcMain.on(Canali.estensioniRispondi, (_e, richiesta: unknown, valore: unknown) => {
    if (typeof richiesta !== 'number') return;
    host.rispondi(richiesta, typeof valore === 'string' || typeof valore === 'number' ? valore : null);
  });
}
