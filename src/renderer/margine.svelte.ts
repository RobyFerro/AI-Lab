import { tick } from 'svelte';
import type { ChatMargineDto, DomandaMargineDto } from '../presentation/contracts/api';
import { t } from './i18n.svelte';
import { applica } from './margineChat';

/** Che cosa mostra il pannello per una sessione. */
export type VistaMargine = { readonly tipo: 'elenco' } | { readonly tipo: 'nuova' } | { readonly tipo: 'chat'; readonly id: string };

/**
 * Le chat a margine (/btw) delle sessioni guardate finora. Le tiene il processo principale, con la loro fila: qui ce n'è una copia,
 * che si aggiorna a ogni cambiamento. Solo di questa finestra sono la vista di ogni sessione e le domande non ancora mandate.
 */
export const margine = $state({
  di: {} as Record<string, ChatMargineDto[]>,
  viste: {} as Record<string, VistaMargine>,
  bozze: {} as Record<string, string>,
});

export function seguiMargine(): () => void {
  return window.ade.margine.suCambio((idSessione, idChat, chat) => {
    const elenco = margine.di[idSessione];
    // Di una sessione mai guardata non si tiene nulla: le chat si leggono tutte quando la si apre.
    if (elenco) margine.di[idSessione] = applica(elenco, idChat, chat);
  });
}

const lette = new Set<string>();
export async function caricaMargine(idSessione: string): Promise<void> {
  if (lette.has(idSessione)) return;
  lette.add(idSessione);
  margine.di[idSessione] = await window.ade.margine.elenco(idSessione);
}

/** La vista di una sessione: quella scelta, se la chat c'è ancora; altrimenti l'elenco, o una chat nuova se non ce ne sono. */
export function vistaMargine(idSessione: string): VistaMargine {
  const elenco = margine.di[idSessione] ?? [], v = margine.viste[idSessione];
  if (v && (v.tipo !== 'chat' || elenco.some((c) => c.id === v.id)) && (v.tipo !== 'elenco' || elenco.length)) return v;
  return elenco.length ? { tipo: 'elenco' } : { tipo: 'nuova' };
}

/** Chi arriva dal pannello si aspetta il fuoco nella vista nuova; chi scrive /btw nella chat resta dove sta. */
let fuoco = false;
export function prendiFuoco(): boolean { const f = fuoco; fuoco = false; return f; }

export function mostraMargine(idSessione: string, vista: VistaMargine, conFuoco = false): void {
  fuoco = conFuoco;
  margine.viste[idSessione] = vista;
  // La richiesta vale per la vista che compare ora: se nessuno la prende non deve toccare, più tardi, a un'altra sessione.
  if (conFuoco) void tick().then(() => (fuoco = false));
}

/** Chiede in una chat (null: in una nuova) e la mostra. */
export async function chiediAMargine(idSessione: string, idChat: string | null, domanda: string, conFuoco = false): Promise<void> {
  const id = await window.ade.margine.chiedi(idSessione, idChat, domanda);
  if (id && id !== idChat) mostraMargine(idSessione, { tipo: 'chat', id }, conFuoco);
}

/** Toglie una domanda dalla fila. Se era l'unica la chat sparisce: ciò che si stava scrivendo lì passa al campo di una chat nuova. */
export function togliDallaFila(idSessione: string, chat: ChatMargineDto, idDomanda: string): void {
  const di = idSessione + '/' + chat.id, nuova = idSessione + '/', bozza = margine.bozze[di];
  if (chat.domande.length === 1) {
    delete margine.bozze[di];
    if (bozza) margine.bozze[nuova] = margine.bozze[nuova] ? margine.bozze[nuova] + '\n' + bozza : bozza;
    mostraMargine(idSessione, { tipo: bozza ? 'nuova' : 'elenco' }, true);
  }
  window.ade.margine.togliDomanda(idSessione, chat.id, idDomanda);
}

/** Perché una domanda non ha avuto risposta. */
export function erroreMargine(d: DomandaMargineDto): string {
  if (d.sintetica) return t('chat:margine.sintetica');
  if (d.esito === 'occupato' || d.esito === 'tempo' || d.esito === 'interrotta') return t('chat:margine.' + d.esito);
  return d.motivo ? t('chat:margine.erroreMotivo', { motivo: d.motivo }) : t('chat:margine.errore');
}
