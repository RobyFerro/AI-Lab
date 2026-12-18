import { createHash } from 'node:crypto';

/**
 * Otto caratteri che cambiano col contenuto: finiscono nel nome dei file che AI Lab scrive nella cartella temporanea comune,
 * così due versioni di AI Lab aperte insieme (quella installata e una in sviluppo) non si sovrascrivono gli script a vicenda.
 */
export const impronta = (testo: string): string => createHash('sha256').update(testo).digest('hex').slice(0, 8);
