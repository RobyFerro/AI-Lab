import type { DatabaseSync } from 'node:sqlite';
import { Sessione } from '../../domain/Sessioni/Aggregates/Sessione';
import type { StatoSessione } from '../../domain/Sessioni/Policies/CicloStato';
import type { IRepositorySessioni } from '../../domain/Sessioni/Repositories/IRepositorySessioni';
import type { IdAgente } from '../../domain/Shared/Agente';
import { ambienteDaTesto } from '../../domain/Ambiente/Policies/OpzioniClaude';

interface Riga {
  id: string; id_progetto: string; nome: string; agente: string; cartella: string;
  id_conversazione: string; modello: string; argomenti: string; gia_avviata: number; stato: string; stato_dal: string; motivo: string | null; creata_il: string; fissata: number; archiviata: number; ambiente: string; interfaccia: string; nome_automatico: number;
}

function daRiga(r: Riga): Sessione {
  return Sessione.ricostruisci({
    id: r.id, idProgetto: r.id_progetto, nome: r.nome, agente: r.agente as IdAgente, cartella: r.cartella,
    idConversazione: r.id_conversazione, modello: r.modello ?? '', argomenti: r.argomenti ?? '', giaAvviata: r.gia_avviata === 1, stato: r.stato as StatoSessione, statoDal: r.stato_dal, motivo: r.motivo ?? undefined, creataIl: r.creata_il, fissata: r.fissata === 1, archiviata: r.archiviata === 1, ambiente: ambienteDaTesto(r.ambiente), nomeAutomatico: r.nome_automatico === 1,
    ...(r.interfaccia === 'chat' || r.interfaccia === 'terminale' ? { interfaccia: r.interfaccia } : {}),
  });
}

export class RepositorySessioniSqlite implements IRepositorySessioni {
  constructor(private readonly db: DatabaseSync) {}

  elenco(): Sessione[] {
    return (this.db.prepare('select * from sessioni').all() as unknown as Riga[]).map(daRiga);
  }

  trova(id: string): Sessione | undefined {
    const r = this.db.prepare('select * from sessioni where id = ?').get(id) as unknown as Riga | undefined;
    return r ? daRiga(r) : undefined;
  }

  salva(s: Sessione): void {
    const d = s.istantanea;
    this.db.prepare(`insert into sessioni(id, id_progetto, nome, agente, cartella, id_conversazione, modello, argomenti, gia_avviata, stato, stato_dal, motivo, creata_il, fissata, archiviata, ambiente, interfaccia, nome_automatico)
      values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      on conflict(id) do update set nome = excluded.nome, cartella = excluded.cartella, id_conversazione = excluded.id_conversazione, modello = excluded.modello,
        gia_avviata = excluded.gia_avviata, stato = excluded.stato, stato_dal = excluded.stato_dal, motivo = excluded.motivo, fissata = excluded.fissata, archiviata = excluded.archiviata, ambiente = excluded.ambiente, interfaccia = excluded.interfaccia, nome_automatico = excluded.nome_automatico`)
      .run(d.id, d.idProgetto, d.nome, d.agente, d.cartella, d.idConversazione, d.modello, d.argomenti, d.giaAvviata ? 1 : 0, d.stato, d.statoDal, d.motivo ?? null, d.creataIl, d.fissata ? 1 : 0, d.archiviata ? 1 : 0, JSON.stringify(d.ambiente ?? {}), d.interfaccia ?? '', d.nomeAutomatico ? 1 : 0);
  }

  rimuovi(id: string): void {
    this.db.prepare('delete from sessioni where id = ?').run(id);
  }
}
