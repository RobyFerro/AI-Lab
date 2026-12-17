import type { Query } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';

export interface RigaAttivita {
  readonly idSessione: string;
  /** null: l'agente non tiene un registro leggibile (Codex, shell) o non ha ancora lavorato. */
  readonly turni: number | null;
  readonly durata: number | null;
  readonly token: number | null;
  readonly cacheLetta: number | null;
}

export interface AttivitaVista {
  readonly oggi: readonly RigaAttivita[];
  readonly totale: { readonly turni: number; readonly durata: number; readonly token: number; readonly cacheLetta: number };
  /** Gli ultimi 7 giorni, dal più vecchio a oggi: token di tutte le sessioni del progetto con un registro. */
  readonly settimana: readonly { readonly giorno: string; readonly token: number }[];
  readonly perAgente: readonly { readonly agente: string; readonly sessioni: number; readonly token: number | null }[];
}

export class AttivitaProgettoQuery implements Query<Result<AttivitaVista>> {
  static readonly tipo = 'Consumi.AttivitaProgetto';
  readonly tipo = AttivitaProgettoQuery.tipo;
  constructor(readonly idProgetto: string, readonly giorno: string) {}
}
