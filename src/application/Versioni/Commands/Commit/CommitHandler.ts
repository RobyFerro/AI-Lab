import { eRelativoSicuro, normalizzaMessaggio } from '../../../../domain/Versioni/Policies/Percorsi';
import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { risolviCopia, type BersaglioCopia } from '../../BersaglioCopia';
import { VersioniErrors } from '../../VersioniErrors';
import { CommitCommand, type EsitoCommit } from './CommitCommand';

/** Commit dei soli file scelti, nella copia di lavoro della sessione o in quella indicata; poi, se chiesto, l'invio al remoto. */
export class CommitHandler implements RequestHandler<CommitCommand, Result<EsitoCommit>> {
  constructor(private readonly p: Porte) {}

  async handle(c: CommitCommand): Promise<Result<EsitoCommit>> {
    const messaggio = normalizzaMessaggio(c.messaggio);
    if (!messaggio) return Result.failure(VersioniErrors.MessaggioVuoto());
    if (c.percorsi.length === 0 && !c.correggi) return Result.failure(VersioniErrors.NessunFile());
    const sbagliato = c.percorsi.find((x) => !eRelativoSicuro(x));
    if (sbagliato !== undefined) return Result.failure(VersioniErrors.PercorsoNonValido(sbagliato));
    const copia = await risolviCopia(this.p, c.bersaglio);
    if (!copia.ok) return Result.failure(copia.error);
    const { radice, sessione: s } = copia.value;
    const fatto = await this.p.scrittoreGit.commit(radice, c.percorsi, messaggio, c.correggi);
    if (!fatto.ok) return Result.failure(fatto.error);
    this.p.log.info('commit', { sessione: s?.id, hash: fatto.value, file: c.percorsi.length, correggi: c.correggi });
    // Senza sessione nessuno se ne prende il merito: il commit è dell'utente.
    if (s) this.p.repositoryAttribuzioni.registra({ hash: fatto.value, idSessione: s.id, origine: 'ade', quando: this.p.orologio.adesso() });
    if (!c.invia) return Result.success({ hash: fatto.value, inviato: false });
    const invio = await this.p.scrittoreGit.push(radice);
    if (!invio.ok) {
      this.p.log.info('push non riuscito dopo il commit', { sessione: s?.id, codice: invio.error.code });
      return Result.success({ hash: fatto.value, inviato: false, motivoInvio: invio.error.description ?? invio.error.message });
    }
    return Result.success({ hash: fatto.value, inviato: true });
  }
}

export const definizione = definisciHandler(CommitCommand.tipo, (p) => new CommitHandler(p));
