import { DatabaseSync } from 'node:sqlite';

const MIGRAZIONI: readonly string[] = [
  `create table progetti(
     id text primary key,
     nome text not null,
     cartella text not null unique,
     ha_git integer not null,
     agente_predefinito text not null,
     dove_lavorano text not null,
     creato_il text not null);
   create table sessioni(
     id text primary key,
     id_progetto text not null references progetti(id),
     nome text not null,
     agente text not null,
     cartella text not null,
     id_conversazione text not null,
     gia_avviata integer not null,
     stato text not null,
     creata_il text not null);`,
  `alter table sessioni add column stato_dal text not null default '';
   alter table sessioni add column motivo text;
   update sessioni set stato_dal = creata_il where stato_dal = '';`,
  `alter table progetti add column modello text not null default '';
   alter table progetti add column comando_preparazione text not null default '';
   alter table progetti add column note text not null default '';
   alter table sessioni add column modello text not null default '';
   alter table sessioni add column argomenti text not null default '';`,
  `create table preferenze(
     chiave text primary key,
     valore text not null);`,
  `create table commit_sessione(
     hash text primary key,
     id_sessione text not null,
     origine text not null,
     quando text not null);
   create index commit_sessione_sessione on commit_sessione(id_sessione);`,
  `create table conversazioni_nascoste(
     id_conversazione text primary key,
     nascosta_il text not null);`,
  `alter table sessioni add column fissata integer not null default 0;`,
  `alter table sessioni add column archiviata integer not null default 0;`,
  `alter table progetti add column ambiente text not null default '';
   alter table sessioni add column ambiente text not null default '';`,
  `alter table sessioni add column interfaccia text not null default '';`,
  `alter table sessioni add column nome_automatico integer not null default 0;`,
  `create table estensioni(
     id text primary key,
     accesa integer not null default 1,
     fidata integer not null default 0);
   create table estensioni_sviluppo(
     cartella text primary key,
     aggiunta_il text not null);`,
];

/** Apre (o crea) il database di AI Lab e applica le migrazioni mancanti, in ordine. */
export function apriDatabase(percorso: string): DatabaseSync {
  const db = new DatabaseSync(percorso);
  db.exec('pragma journal_mode = wal; pragma foreign_keys = on;');
  db.exec('create table if not exists migrazioni(versione integer primary key, applicata_il text not null)');
  const fatte = new Set((db.prepare('select versione from migrazioni').all() as { versione: number }[]).map((r) => r.versione));
  MIGRAZIONI.forEach((sql, i) => {
    const versione = i + 1;
    if (fatte.has(versione)) return;
    db.exec('begin');
    try {
      db.exec(sql);
      db.prepare('insert into migrazioni(versione, applicata_il) values (?, ?)').run(versione, new Date().toISOString());
      db.exec('commit');
    } catch (e) {
      db.exec('rollback');
      throw e;
    }
  });
  return db;
}
