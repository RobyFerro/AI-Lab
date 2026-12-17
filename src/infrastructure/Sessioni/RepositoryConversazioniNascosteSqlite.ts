import type { DatabaseSync } from 'node:sqlite';
import type { IRepositoryConversazioniNascoste } from '../../domain/Sessioni/Repositories/IRepositoryConversazioniNascoste';

export class RepositoryConversazioniNascosteSqlite implements IRepositoryConversazioniNascoste {
  constructor(private readonly db: DatabaseSync) {}

  nascondi(idConversazione: string, quando: string): void {
    this.db.prepare('insert into conversazioni_nascoste(id_conversazione, nascosta_il) values (?, ?) on conflict(id_conversazione) do nothing').run(idConversazione, quando);
  }

  elenco(): ReadonlySet<string> {
    return new Set((this.db.prepare('select id_conversazione from conversazioni_nascoste').all() as { id_conversazione: string }[]).map((r) => r.id_conversazione));
  }
}
