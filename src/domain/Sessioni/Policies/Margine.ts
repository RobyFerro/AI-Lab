import { LUNGHEZZA_NOME_AUTOMATICO, nomeDaMessaggio } from './NomeAutomatico';

/** Le misure delle chat a margine: quanto è lunga una domanda, un titolo, e quanto del già detto accompagna la domanda dopo. */
export const LIMITI_MARGINE = { domanda: 4000, titolo: 80, storia: 10, rispostaInStoria: 8000 } as const;

/**
 * Una domanda a margine (/btw). in-fila: aspetta che Claude Code finisca con un'altra; attesa: ci sta rispondendo.
 * esito, quando lo stato è errore: occupato, tempo (nessuna risposta in tempo), interrotta (AI Lab si è chiuso prima), errore.
 * sintetica: la risposta è di Claude Code, non del modello (non ha potuto chiedere).
 */
export interface DomandaAMargine {
  readonly id: string;
  readonly domanda: string;
  readonly risposta: string;
  readonly stato: 'in-fila' | 'attesa' | 'fatto' | 'errore';
  readonly esito: '' | 'occupato' | 'tempo' | 'errore' | 'interrotta';
  readonly motivo: string;
  readonly sintetica: boolean;
}

/** Una chat a margine di una sessione: domande che si seguono fra loro e non entrano nella conversazione. */
export interface ChatAMargine {
  readonly id: string;
  readonly titolo: string;
  readonly creataIl: string;
  readonly aggiornataIl: string;
  /** È arrivata una risposta che nessuno ha ancora guardato. */
  readonly daLeggere: boolean;
  readonly domande: readonly DomandaAMargine[];
}

/** Il titolo di una chat dalla sua prima domanda, come il nome automatico di una sessione; qui però ce n'è sempre uno. */
export function titoloDaDomanda(domanda: string): string {
  return nomeDaMessaggio(domanda) ?? domanda.trim().split(/\r?\n/)[0]!.slice(0, LUNGHEZZA_NOME_AUTOMATICO).trim();
}

/** Ciò che accompagna una domanda: le precedenti della stessa chat a cui il modello ha risposto. */
export function storiaPrimaDi(chat: ChatAMargine, idDomanda: string): { domanda: string; risposta: string }[] {
  return chat.domande
    .slice(0, chat.domande.findIndex((d) => d.id === idDomanda))
    .filter((d) => d.stato === 'fatto' && !d.sintetica)
    .slice(-LIMITI_MARGINE.storia)
    .map((d) => ({ domanda: d.domanda, risposta: d.risposta.slice(0, LIMITI_MARGINE.rispostaInStoria) }));
}

/** Alla riapertura di AI Lab nessuno sta più rispondendo: ciò che era a metà si dice interrotto. */
export function dopoLaRiapertura(chat: ChatAMargine): ChatAMargine {
  return { ...chat, domande: chat.domande.map((d) => (d.stato === 'in-fila' || d.stato === 'attesa' ? { ...d, stato: 'errore', esito: 'interrotta' } : d)) };
}
