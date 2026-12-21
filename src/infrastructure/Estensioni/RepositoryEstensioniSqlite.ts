import type { DatabaseSync } from 'node:sqlite';
import type { IRepositoryEstensioni, SceltaEstensione } from '../../domain/Estensioni/Repositories/IRepositoryEstensioni';

export class RepositoryEstensioniSqlite implements IRepositoryEstensioni {
  constructor(private readonly db: DatabaseSync) {}

  cartelleSviluppo(): readonly string[] {
    return (this.db.prepare('select cartella from estensioni_sviluppo order by aggiunta_il, cartella').all() as { cartella: string }[]).map((r) => r.cartella);
  }

  aggiungiSviluppo(cartella: string, quando: string): void {
    this.db.prepare('insert into estensioni_sviluppo(cartella, aggiunta_il) values (?, ?) on conflict(cartella) do nothing').run(cartella, quando);
  }

  togliSviluppo(cartella: string): void {
    this.db.prepare('delete from estensioni_sviluppo where cartella = ?').run(cartella);
  }

  scelte(): ReadonlyMap<string, SceltaEstensione> {
    const righe = this.db.prepare('select id, accesa, fidata from estensioni').all() as { id: string; accesa: number; fidata: number }[];
    return new Map(righe.map((r) => [r.id, { accesa: r.accesa === 1, fidata: r.fidata === 1 }]));
  }

  imposta(id: string, s: SceltaEstensione): void {
    this.db.prepare('insert into estensioni(id, accesa, fidata) values (?, ?, ?) on conflict(id) do update set accesa = excluded.accesa, fidata = excluded.fidata')
      .run(id, s.accesa ? 1 : 0, s.fidata ? 1 : 0);
  }

  dimentica(id: string): void {
    this.db.prepare('delete from estensioni where id = ?').run(id);
  }
}
