import type { DatabaseSync } from 'node:sqlite';
import { RepositoryPreferenzeSqlite } from './RepositoryPreferenzeSqlite';

export function registraPreferenzeInfrastructure(db: DatabaseSync) {
  return { repositoryPreferenze: new RepositoryPreferenzeSqlite(db) };
}
