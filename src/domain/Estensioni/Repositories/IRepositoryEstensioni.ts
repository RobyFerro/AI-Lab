/** Ciò che l'utente ha deciso di un'estensione. Un'estensione mai vista è accesa e non ancora confermata. */
export interface SceltaEstensione {
  readonly accesa: boolean;
  /** L'utente ha confermato che l'estensione può eseguire codice con i suoi permessi. */
  readonly fidata: boolean;
}

export const SCELTA_INIZIALE: SceltaEstensione = { accesa: true, fidata: false };

export interface IRepositoryEstensioni {
  /** Le cartelle caricate in modalità sviluppo, nell'ordine in cui sono state aggiunte. */
  cartelleSviluppo(): readonly string[];
  aggiungiSviluppo(cartella: string, quando: string): void;
  togliSviluppo(cartella: string): void;
  scelte(): ReadonlyMap<string, SceltaEstensione>;
  imposta(id: string, scelta: SceltaEstensione): void;
  dimentica(id: string): void;
}
