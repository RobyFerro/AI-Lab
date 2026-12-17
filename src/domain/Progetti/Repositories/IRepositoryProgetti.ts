import type { Progetto } from '../Aggregates/Progetto';

export interface IRepositoryProgetti {
  elenco(): Progetto[];
  trova(id: string): Progetto | undefined;
  trovaPerCartella(cartella: string): Progetto | undefined;
  salva(progetto: Progetto): void;
  /** Toglie il progetto e le sue sessioni salvate; niente sul disco. */
  rimuovi(id: string): void;
}
