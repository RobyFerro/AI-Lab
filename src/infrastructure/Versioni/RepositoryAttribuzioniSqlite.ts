import type { DatabaseSync } from 'node:sqlite';
import type { Attribuzione, OrigineAttribuzione } from '../../domain/Versioni/Policies/Attribuzione';
import type { IRepositoryAttribuzioni } from '../../domain/Versioni/Repositories/IRepositoryAttribuzioni';

export class RepositoryAttribuzioniSqlite implements IRepositoryAttribuzioni {
  constructor(private readonly db: DatabaseSync) {}

  registra(a: Attribuzione): void {
    this.db.prepare('insert into commit_sessione(hash, id_sessione, origine, quando) values (?, ?, ?, ?) on conflict(hash) do nothing').run(a.hash, a.idSessione, a.origine, a.quando);
  }

  perSessioni(idSessioni: readonly string[]): Attribuzione[] {
    if (idSessioni.length === 0) return [];
    const righe = this.db.prepare(`select hash, id_sessione, origine, quando from commit_sessione where id_sessione in (${idSessioni.map(() => '?').join(',')})`).all(...idSessioni) as { hash: string; id_sessione: string; origine: OrigineAttribuzione; quando: string }[];
    return righe.map((r) => ({ hash: r.hash, idSessione: r.id_sessione, origine: r.origine, quando: r.quando }));
  }
}
