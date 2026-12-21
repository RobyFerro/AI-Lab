/** Quanto è lungo, al più, il nome che una sessione prende dal primo messaggio. */
export const LUNGHEZZA_NOME_AUTOMATICO = 48;

/**
 * Il nome di una sessione dal suo primo messaggio: la prima riga con del testo, senza le citazioni di file (@percorso),
 * tagliata a una parola intera. Undefined se non c'è nulla da cui prenderlo, o se il messaggio è un comando (/compact…):
 * allora si aspetta il prossimo.
 */
export function nomeDaMessaggio(testo: string): string | undefined {
  if (/^\s*\//.test(testo)) return undefined;
  const riga = testo.split(/\r?\n/).map((r) => r.replace(/@"[^"]*"|@\S+/g, ' ').replace(/[\s\u0000-\u001f]+/g, ' ').trim()).find((r) => /[\p{L}\p{N}]/u.test(r));
  if (!riga) return undefined;
  if (riga.length <= LUNGHEZZA_NOME_AUTOMATICO) return riga;
  const taglio = riga.slice(0, LUNGHEZZA_NOME_AUTOMATICO);
  const spazio = taglio.lastIndexOf(' ');
  return (spazio >= LUNGHEZZA_NOME_AUTOMATICO / 2 ? taglio.slice(0, spazio) : taglio).replace(/[\s,.;:–—-]+$/, '') + '…';
}
