import type { Consumi } from '../Consumi/ILettoreConsumi';
import type { Sessione } from '../../domain/Sessioni/Aggregates/Sessione';
import { eHash } from '../../domain/Versioni/Policies/Attribuzione';
import type { Porte } from '../Porte';

/** Ricorda i commit che il registro dell'agente dice fatti da questa sessione. */
export function ricordaCommitDelRegistro(p: Porte, sessione: Sessione, consumi: Consumi | undefined): void {
  for (const hash of consumi?.commitFatti ?? []) {
    if (eHash(hash)) p.repositoryAttribuzioni.registra({ hash, idSessione: sessione.id, origine: 'registro', quando: p.orologio.adesso() });
  }
}

/**
 * Le sessioni che possono aver fatto commit visibili da questa copia: tutte quelle del progetto,
 * perché un commit fatto in un worktree resta suo anche dopo l'unione nel ramo principale.
 */
export function sessioniDelProgetto(p: Porte, idProgetto: string): Sessione[] {
  return p.repositorySessioni.elenco().filter((s) => s.istantanea.idProgetto === idProgetto);
}
