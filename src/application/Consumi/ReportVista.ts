import type { TestoCodificato } from '../../domain/Shared/TestoCodificato';

export interface ReportVista {
  readonly disponibile: boolean;
  /** Perché non c'è (agente senza registro leggibile, conversazione non ancora iniziata). */
  readonly motivo: TestoCodificato | null;
  readonly modello: string | null;
  readonly inizio: string | null;
  readonly turni: number;
  readonly ingresso: number;
  readonly uscita: number;
  readonly cacheLetta: number;
  readonly cacheScritta: number;
  readonly contesto: number;
  readonly finestra: number;
  readonly perTurno: readonly number[];
  readonly rispostaMedia: number | null;
  readonly durataTotale: number;
  readonly azioni: readonly { readonly ora: string; readonly strumento: string; readonly dettaglio: string }[];
  /** Commit attribuiti a questa sessione (pannello Commit di AI Lab o git commit nel registro). */
  readonly commit: number;
  /** Subagent e agenti dei workflow: quanti hanno lavorato e i loro token, già compresi nei totali. */
  readonly subagenti: { readonly numero: number; readonly token: number };
  readonly oggi: { readonly token: number; readonly durata: number; readonly turni: number; readonly cacheLetta: number };
}
