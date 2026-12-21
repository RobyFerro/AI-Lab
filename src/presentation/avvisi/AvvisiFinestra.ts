import { Notification } from 'electron';
import type { IAvvisiInterfaccia } from '../../application/Sessioni/IAvvisiInterfaccia';
import type { SessioneVista } from '../../application/Sessioni/SessioneVista';
import { Canali } from '../contracts/api';
import { t } from '../lingua/i18n';
import { sessioneDto } from '../risposte/Dto';
import type { Finestre } from '../finestre/Finestre';

/** Il lato risposta verso la finestra: ciò che l'interfaccia deve sapere senza averlo chiesto. */
export class AvvisiFinestra implements IAvvisiInterfaccia {
  constructor(private readonly finestre: Finestre) {}

  sessioneCambiata(sessione: SessioneVista, notificaPermessa: boolean): void {
    const dto = sessioneDto(sessione);
    // Tutte le finestre: la principale ne tiene l'elenco, una staccata ne mostra stato e nome.
    this.finestre.aTutte(Canali.sessioneCambiata, dto);
    // Con AI Lab in primo piano basta l'avviso nella finestra; altrimenti serve la notifica di Windows.
    if (notificaPermessa && sessione.stato === 'ti-aspetta' && !this.finestre.inPrimoPiano() && Notification.isSupported()) {
      const n = new Notification({ title: t('notifica.tiAspetta.titolo', { nome: sessione.nome }), body: dto.motivo ?? t('notifica.tiAspetta.testo') });
      n.on('click', () => {
        // Si porta davanti la finestra che mostra la sessione; solo la principale deve anche sceglierla fra le schede.
        const f = this.finestre.di(sessione.id);
        if (!f) return;
        if (f.isMinimized()) f.restore();
        f.focus();
        if (f === this.finestre.principale) f.webContents.send(Canali.vaiASessione, sessione.id);
      });
      n.show();
    }
  }
}
