import type { DatabaseSync } from 'node:sqlite';
import { Progetto, type DoveLavorano } from '../../domain/Progetti/Aggregates/Progetto';
import type { IRepositoryProgetti } from '../../domain/Progetti/Repositories/IRepositoryProgetti';
import type { IdAgente } from '../../domain/Shared/Agente';
import { ambienteDaTesto } from '../../domain/Ambiente/Policies/OpzioniClaude';

interface Riga {
  id: string; nome: string; cartella: string; ha_git: number;
  agente_predefinito: string; dove_lavorano: string; modello: string; comando_preparazione: string; note: string; creato_il: string; ambiente: string;
}

function daRiga(r: Riga): Progetto {
  return Progetto.ricostruisci({
    id: r.id, nome: r.nome, cartella: r.cartella, haGit: r.ha_git === 1,
    agentePredefinito: r.agente_predefinito as IdAgente, doveLavorano: r.dove_lavorano as DoveLavorano,
    modello: r.modello ?? '', comandoPreparazione: r.comando_preparazione ?? '', note: r.note ?? '', creatoIl: r.creato_il, ambiente: ambienteDaTesto(r.ambiente),
  });
}

export class RepositoryProgettiSqlite implements IRepositoryProgetti {
  constructor(private readonly db: DatabaseSync) {}

  elenco(): Progetto[] {
    return (this.db.prepare('select * from progetti').all() as unknown as Riga[]).map(daRiga);
  }

  trova(id: string): Progetto | undefined {
    const r = this.db.prepare('select * from progetti where id = ?').get(id) as unknown as Riga | undefined;
    return r ? daRiga(r) : undefined;
  }

  trovaPerCartella(cartella: string): Progetto | undefined {
    const r = this.db.prepare('select * from progetti where lower(cartella) = lower(?)').get(cartella) as unknown as Riga | undefined;
    return r ? daRiga(r) : undefined;
  }

  salva(p: Progetto): void {
    const d = p.dati;
    this.db.prepare(`insert into progetti(id, nome, cartella, ha_git, agente_predefinito, dove_lavorano, modello, comando_preparazione, note, creato_il, ambiente)
      values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      on conflict(id) do update set nome = excluded.nome, cartella = excluded.cartella, ha_git = excluded.ha_git,
        agente_predefinito = excluded.agente_predefinito, dove_lavorano = excluded.dove_lavorano,
        modello = excluded.modello, comando_preparazione = excluded.comando_preparazione, note = excluded.note, ambiente = excluded.ambiente`)
      .run(d.id, d.nome, d.cartella, d.haGit ? 1 : 0, d.agentePredefinito, d.doveLavorano, d.modello, d.comandoPreparazione, d.note, d.creatoIl, JSON.stringify(d.ambiente ?? {}));
  }

  rimuovi(id: string): void {
    this.db.exec('begin');
    try {
      this.db.prepare('delete from sessioni where id_progetto = ?').run(id);
      this.db.prepare('delete from progetti where id = ?').run(id);
      this.db.exec('commit');
    } catch (e) {
      this.db.exec('rollback');
      throw e;
    }
  }
}
