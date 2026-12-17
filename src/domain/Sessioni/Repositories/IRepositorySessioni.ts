import type { Sessione } from '../Aggregates/Sessione';

export interface IRepositorySessioni {
  elenco(): Sessione[];
  trova(id: string): Sessione | undefined;
  salva(sessione: Sessione): void;
  rimuovi(id: string): void;
}
