import type { DatabaseSync } from 'node:sqlite';
import { IspettoreCartelleSuDisco } from './IspettoreCartelleSuDisco';
import { CreatoreCartelleSuDisco } from './CreatoreCartelleSuDisco';
import { RepositoryProgettiSqlite } from './RepositoryProgettiSqlite';

export function registraProgettiInfrastructure(db: DatabaseSync) {
  return {
    repositoryProgetti: new RepositoryProgettiSqlite(db),
    ispettoreCartelle: new IspettoreCartelleSuDisco(),
    creatoreCartelle: new CreatoreCartelleSuDisco(),
  };
}
