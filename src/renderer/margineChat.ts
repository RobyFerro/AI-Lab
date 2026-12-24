import type { ChatMargineDto } from '../presentation/contracts/api';

// Ciò che il pannello delle chat a margine dice di ognuna. Niente pagina qui: si prova da solo.

/** L'elenco dopo il cambiamento di una chat (null: eliminata). */
export function applica(elenco: readonly ChatMargineDto[], idChat: string, chat: ChatMargineDto | null): ChatMargineDto[] {
  if (!chat) return elenco.filter((c) => c.id !== idChat);
  return elenco.some((c) => c.id === idChat) ? elenco.map((c) => (c.id === idChat ? chat : c)) : [...elenco, chat];
}

/** In cima quella usata per ultima. */
export function ordinate(elenco: readonly ChatMargineDto[]): ChatMargineDto[] {
  return [...elenco].sort((a, b) => b.aggiornataIl.localeCompare(a.aggiornataIl));
}

/** L'elenco nell'ordine che aveva, con in cima le chat nuove: mentre lo si usa le righe non si spostano sotto le dita. */
export function nellOrdine(elenco: readonly ChatMargineDto[], ids: readonly string[]): ChatMargineDto[] {
  const posto = new Map(ids.map((id, i) => [id, i]));
  return ordinate(elenco).sort((a, b) => (posto.get(a.id) ?? -1) - (posto.get(b.id) ?? -1));
}

export type StatoChatMargine = 'risponde' | 'in-fila' | 'errore' | 'da-leggere' | '';

/** Che cosa c'è da sapere di una chat senza aprirla. */
export function statoDi(chat: ChatMargineDto): StatoChatMargine {
  if (chat.domande.some((d) => d.stato === 'attesa')) return 'risponde';
  if (chat.domande.some((d) => d.stato === 'in-fila')) return 'in-fila';
  const ultima = chat.domande.at(-1);
  // Una risposta sintetica è di Claude Code, che non ha potuto chiedere al modello: vale come non riuscita.
  if (ultima?.stato === 'errore' || ultima?.sintetica) return 'errore';
  return chat.daLeggere ? 'da-leggere' : '';
}

/** La prima riga dell'ultima risposta, senza i segni del Markdown. */
export function anteprima(chat: ChatMargineDto): string {
  const risposta = chat.domande.findLast((d) => d.stato === 'fatto' && !d.sintetica)?.risposta ?? '';
  const riga = risposta.split(/\r?\n/).find((r) => r.trim() && !/^\s*(```|~~~|[-*_]{3,}\s*$)/.test(r)) ?? '';
  return riga
    .replace(/^\s*(#{1,6}|>|[-*+]|\d+[.)])\s+/, '')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\*\*|__|`/g, '')
    .trim();
}

/** Le chat con una risposta da leggere e quelle in corso, senza contare fra le prime quella che si sta guardando. */
export function conta(elenco: readonly ChatMargineDto[], guardata: string | null): { daLeggere: number; inCorso: number } {
  return {
    daLeggere: elenco.filter((c) => c.daLeggere && c.id !== guardata).length,
    inCorso: elenco.filter((c) => ['risponde', 'in-fila'].includes(statoDi(c))).length,
  };
}
