import type { DatabaseSync } from 'node:sqlite';
import type { ChiavePreferenza } from '../../domain/Preferenze/Policies/Preferenze';
import type { ChiaveInterna, IRepositoryPreferenze } from '../../domain/Preferenze/Repositories/IRepositoryPreferenze';

export class RepositoryPreferenzeSqlite implements IRepositoryPreferenze {
  constructor(private readonly db: DatabaseSync) {}

  leggi(): Readonly<Record<string, string>> {
    const righe = this.db.prepare('select chiave, valore from preferenze').all() as { chiave: string; valore: string }[];
    return Object.fromEntries(righe.map((r) => [r.chiave, r.valore]));
  }

  imposta(chiave: ChiavePreferenza | ChiaveInterna, valore: string): void {
    if (valore === '') this.db.prepare('delete from preferenze where chiave = ?').run(chiave);
    else this.db.prepare('insert into preferenze(chiave, valore) values (?, ?) on conflict(chiave) do update set valore = excluded.valore').run(chiave, valore);
  }
}
