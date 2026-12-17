import type { SessioneVista } from './SessioneVista';

/** Ciò che va spinto verso l'interfaccia senza che l'abbia chiesto. */
export interface IAvvisiInterfaccia {
  /** notificaPermessa: le preferenze consentono la notifica di Windows (se AI Lab non è in primo piano). */
  sessioneCambiata(sessione: SessioneVista, notificaPermessa: boolean): void;
}
