/** Le conversazioni degli agenti che l'utente ha eliminato da AI Lab: restano sul disco, ma AI Lab non le mostra più. */
export interface IRepositoryConversazioniNascoste {
  /** Se è già nascosta non cambia nulla. */
  nascondi(idConversazione: string, quando: string): void;
  elenco(): ReadonlySet<string>;
}
