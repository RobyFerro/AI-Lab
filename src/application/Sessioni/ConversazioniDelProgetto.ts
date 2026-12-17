import type { Progetto } from '../../domain/Progetti/Aggregates/Progetto';
import type { Porte } from '../Porte';
import type { ConversazioneTrovata } from './ILettoreConversazioni';

/** Le conversazioni di Claude Code nelle cartelle del progetto (principale e worktree) che nessuna sessione di AI Lab usa
 *  e che l'utente non ha eliminato da AI Lab. */
export async function conversazioniDelProgetto(p: Porte, progetto: Progetto): Promise<ConversazioneTrovata[]> {
  const copie = progetto.dati.haGit ? (await p.lettoreGit.copieDiLavoro(progetto.cartella)).map((c) => c.percorso) : [];
  const cartelle = [...new Map([progetto.cartella, ...copie].map((c) => [c.toLowerCase(), c])).values()];
  const giaInAde = new Set(p.repositorySessioni.elenco().map((s) => s.istantanea.idConversazione));
  const nascoste = p.repositoryConversazioniNascoste.elenco();
  const tutte = (await Promise.all(cartelle.map((c) => p.lettoreConversazioni.elenca(c)))).flat();
  // Un worktree dentro la cartella principale viene trovato due volte: una basta.
  const trovate = [...new Map(tutte.map((c) => [c.id, c])).values()].map((c) => ({ ...c, cartellaEsiste: !!p.ispettoreCartelle.cartellaEsistente(c.cartella) }));
  return trovate.filter((c) => !giaInAde.has(c.id) && !nascoste.has(c.id)).sort((a, b) => (b.ultimo ?? '').localeCompare(a.ultimo ?? ''));
}
