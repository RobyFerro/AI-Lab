import type { DatabaseSync } from 'node:sqlite';
import { PreparatoreWorktreeDisco } from './PreparatoreWorktreeDisco';
import { RepositoryAttribuzioniSqlite } from './RepositoryAttribuzioniSqlite';
import { LettoreGitCli } from './LettoreGitCli';
import { ScrittoreGitCli } from './ScrittoreGitCli';

export function registraVersioniInfrastructure(db: DatabaseSync) {
  return { lettoreGit: new LettoreGitCli(), scrittoreGit: new ScrittoreGitCli(), preparatoreWorktree: new PreparatoreWorktreeDisco(), repositoryAttribuzioni: new RepositoryAttribuzioniSqlite(db) };
}
