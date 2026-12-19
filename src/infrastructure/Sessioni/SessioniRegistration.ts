import { RilevatoreAgentiPath } from './RilevatoreAgentiPath';
import type { DatabaseSync } from 'node:sqlite';
import type { EventoAgente } from '../../domain/Sessioni/Policies/CicloStato';
import { CanaleHook } from './CanaleHook';
import { CanaleBrowser } from './CanaleBrowser';
import { GestoreTerminali } from './GestoreTerminali';
import { PilotaBrowser } from './Agenti/PilotaBrowser';
import { ChatClaude } from './Chat/ChatClaude';
import { RepositorySessioniSqlite } from './RepositorySessioniSqlite';
import { RepositoryConversazioniNascosteSqlite } from './RepositoryConversazioniNascosteSqlite';

/** Una sola fonte di eventi per l'applicazione: gli hook e l'uscita dei processi passano entrambi da qui. */
export class EventiAgenti {
  private ascoltatore: (id: string, evento: EventoAgente) => void = () => undefined;
  suEvento(a: (id: string, evento: EventoAgente) => void): void { this.ascoltatore = a; }
  emetti = (id: string, evento: EventoAgente): void => this.ascoltatore(id, evento);
}

export function registraSessioniInfrastructure(db: DatabaseSync, cartellaTemporanea: string) {
  const eventiAgenti = new EventiAgenti();
  const canaleHook = new CanaleHook(eventiAgenti.emetti);
  const canaleBrowser = new CanaleBrowser();
  const pilota = new PilotaBrowser(cartellaTemporanea);
  const chat = new ChatClaude(eventiAgenti.emetti);
  const terminali = new GestoreTerminali(canaleHook, cartellaTemporanea, eventiAgenti.emetti, canaleBrowser, pilota, chat);
  return {
    porte: { repositorySessioni: new RepositorySessioniSqlite(db), repositoryConversazioniNascoste: new RepositoryConversazioniNascosteSqlite(db), avviatoreAgenti: terminali, rilevatoreAgenti: new RilevatoreAgentiPath() },
    terminali,
    canaleHook,
    canaleBrowser,
    pilota,
    chat,
    eventiAgenti,
  };
}
