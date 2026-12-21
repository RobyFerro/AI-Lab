import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { Progetto } from '../../../src/domain/Progetti/Aggregates/Progetto';
import { Sessione } from '../../../src/domain/Sessioni/Aggregates/Sessione';
import { apriDatabase } from '../../../src/infrastructure/Common/Database';
import { RepositoryProgettiSqlite } from '../../../src/infrastructure/Progetti/RepositoryProgettiSqlite';
import { RepositorySessioniSqlite } from '../../../src/infrastructure/Sessioni/RepositorySessioniSqlite';

const cartelle: string[] = [];
afterEach(() => { for (const c of cartelle.splice(0)) rmSync(c, { recursive: true, force: true }); });

describe('Persistenza su SQLite', () => {
  it('Progetti e sessioni sopravvivono alla riapertura del database', () => {
    const c = mkdtempSync(join(tmpdir(), 'ade-test-'));
    cartelle.push(c);
    const file = join(c, 'ade.db');
    let db = apriDatabase(file);
    new RepositoryProgettiSqlite(db).salva(Progetto.nuovo('p1', 'Negozio', 'C:\\repos\\negozio', true, '2026-12-15'));
    const s = Sessione.nuova({ id: 's1', idProgetto: 'p1', nome: 'carrello', agente: 'claude', cartella: 'C:\\repos\\negozio', idConversazione: 'c1', modello: 'opus', argomenti: '--verbose', creataIl: '2026-12-15' });
    s.segnaAvviata(true, 'T1');
    s.applica({ tipo: 'prompt' }, 'T2');
    s.applica({ tipo: 'attesa', motivo: 'Claude chiede il permesso di usare Bash' }, 'T3');
    new RepositorySessioniSqlite(db).salva(s);
    db.close();

    db = apriDatabase(file);
    expect(new RepositoryProgettiSqlite(db).trovaPerCartella('c:\\REPOS\\negozio')?.nome).toBe('Negozio');
    expect(new RepositorySessioniSqlite(db).trova('s1')?.istantanea).toMatchObject({ giaAvviata: true, stato: 'ti-aspetta', statoDal: 'T3', motivo: 'Claude chiede il permesso di usare Bash', modello: 'opus', argomenti: '--verbose' });
    db.close();
  });

  it('Nome, fissata e nuova conversazione si salvano anche su una sessione che esiste già', () => {
    const c = mkdtempSync(join(tmpdir(), 'ade-test-'));
    cartelle.push(c);
    const file = join(c, 'ade.db');
    let db = apriDatabase(file);
    new RepositoryProgettiSqlite(db).salva(Progetto.nuovo('p1', 'Negozio', 'C:\\repos\\negozio', true, '2026-12-15'));
    const s = Sessione.nuova({ id: 's1', idProgetto: 'p1', nome: 'prima', agente: 'claude', cartella: 'C:\\repos\\negozio', idConversazione: 'c1', modello: '', argomenti: '', creataIl: '2026-12-15' });
    new RepositorySessioniSqlite(db).salva(s);
    s.rinomina('dopo'); s.fissa(true); s.ricomincia('c2');
    new RepositorySessioniSqlite(db).salva(s);
    db.close();
    db = apriDatabase(file);
    expect(new RepositorySessioniSqlite(db).trova('s1')?.istantanea).toMatchObject({ nome: 'dopo', fissata: true, idConversazione: 'c2' });
    db.close();
  });

  it('Il modello scelto a sessione aperta e la conversazione in cui continua si salvano su una sessione che esiste già', () => {
    const c = mkdtempSync(join(tmpdir(), 'ade-test-'));
    cartelle.push(c);
    const file = join(c, 'ade.db');
    let db = apriDatabase(file);
    new RepositoryProgettiSqlite(db).salva(Progetto.nuovo('p1', 'Negozio', 'C:\\repos\\negozio', true, '2026-12-15'));
    const s = Sessione.nuova({ id: 's1', idProgetto: 'p1', nome: 'prima', agente: 'claude', cartella: 'C:\\repos\\negozio', idConversazione: 'c1', modello: 'haiku', argomenti: '--verbose', creataIl: '2026-12-15' });
    s.segnaAvviata(true, 'T1');
    new RepositorySessioniSqlite(db).salva(s);
    s.usaModello('sonnet'); s.continuaIn('c2');
    new RepositorySessioniSqlite(db).salva(s);
    db.close();
    db = apriDatabase(file);
    expect(new RepositorySessioniSqlite(db).trova('s1')?.istantanea).toMatchObject({ modello: 'sonnet', idConversazione: 'c2', giaAvviata: true, argomenti: '--verbose' });
    db.close();
  });

  it('Una sessione creata senza nome resta in attesa del primo messaggio anche alla riapertura; poi il nome è suo', () => {
    const c = mkdtempSync(join(tmpdir(), 'ade-test-'));
    cartelle.push(c);
    const file = join(c, 'ade.db');
    let db = apriDatabase(file);
    new RepositoryProgettiSqlite(db).salva(Progetto.nuovo('p1', 'Negozio', 'C:\\repos\\negozio', true, '2026-12-15'));
    new RepositorySessioniSqlite(db).salva(Sessione.nuova({ id: 's1', idProgetto: 'p1', nome: 'Nuova sessione', agente: 'claude', cartella: 'C:\\repos\\negozio', idConversazione: 'c1', modello: '', argomenti: '', creataIl: '2026-12-15', nomeAutomatico: true }));
    db.close();
    db = apriDatabase(file);
    const s = new RepositorySessioniSqlite(db).trova('s1')!;
    expect(s.istantanea.nomeAutomatico).toBe(true);
    s.nominaDalMessaggio('Conta gli ordini');
    new RepositorySessioniSqlite(db).salva(s);
    db.close();
    db = apriDatabase(file);
    expect(new RepositorySessioniSqlite(db).trova('s1')?.istantanea).toMatchObject({ nome: 'Conta gli ordini', nomeAutomatico: false });
    db.close();
  });

  it('Una sessione tolta non torna alla riapertura; le altre restano', () => {
    const c = mkdtempSync(join(tmpdir(), 'ade-test-'));
    cartelle.push(c);
    const file = join(c, 'ade.db');
    let db = apriDatabase(file);
    new RepositoryProgettiSqlite(db).salva(Progetto.nuovo('p1', 'Negozio', 'C:\\repos\\negozio', true, '2026-12-15'));
    const repo = new RepositorySessioniSqlite(db);
    for (const id of ['s1', 's2']) repo.salva(Sessione.nuova({ id, idProgetto: 'p1', nome: id, agente: 'claude', cartella: 'C:\\repos\\negozio', idConversazione: 'c-' + id, modello: '', argomenti: '', creataIl: '2026-12-15' }));
    repo.rimuovi('s1');
    db.close();

    db = apriDatabase(file);
    expect(new RepositorySessioniSqlite(db).elenco().map((s) => s.id)).toEqual(['s2']);
    db.close();
  });
});
