import { Notification, type BrowserWindow } from 'electron';
import type { IAvvisiInterfaccia } from '../../application/Sessioni/IAvvisiInterfaccia';
import type { SessioneVista } from '../../application/Sessioni/SessioneVista';
import { Canali } from '../contracts/api';

/** Il lato risposta verso la finestra: ciò che l'interfaccia deve sapere senza averlo chiesto. */
export class AvvisiFinestra implements IAvvisiInterfaccia {
  constructor(private readonly finestra: () => BrowserWindow | null) {}

  sessioneCambiata(sessione: SessioneVista, notificaPermessa: boolean): void {
    const f = this.finestra();
    if (!f || f.isDestroyed()) return;
    f.webContents.send(Canali.sessioneCambiata, sessione);
    // Con AI Lab in primo piano basta l'avviso nella finestra; altrimenti serve la notifica di Windows.
    if (notificaPermessa && sessione.stato === 'ti-aspetta' && !f.isFocused() && Notification.isSupported()) {
      const n = new Notification({ title: `${sessione.nome} ti aspetta`, body: sessione.motivo ?? 'Rispondi nel suo terminale.' });
      n.on('click', () => {
        if (f.isDestroyed()) return;
        if (f.isMinimized()) f.restore();
        f.focus();
        f.webContents.send(Canali.vaiASessione, sessione.id);
      });
      n.show();
    }
  }
}
