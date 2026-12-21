import type { DatabaseSync } from 'node:sqlite';
import { LettoreEstensioniDisco } from './LettoreEstensioniDisco';
import { RepositoryEstensioniSqlite } from './RepositoryEstensioniSqlite';

export function registraEstensioniInfrastructure(db: DatabaseSync, cartellaInstallate: string) {
  return { repositoryEstensioni: new RepositoryEstensioniSqlite(db), lettoreEstensioni: new LettoreEstensioniDisco(cartellaInstallate) };
}
