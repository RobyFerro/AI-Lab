import type { IdAgente } from '../../Shared/Agente';
import type { ValoriAmbiente } from '../../Ambiente/Policies/OpzioniClaude';

export type DoveLavorano = 'principale' | 'worktree';

export interface DatiProgetto {
  readonly id: string;
  readonly nome: string;
  readonly cartella: string;
  readonly haGit: boolean;
  readonly agentePredefinito: IdAgente;
  readonly doveLavorano: DoveLavorano;
  /** Il modello con cui partono le nuove sessioni; vuoto = quello predefinito dell'agente. */
  readonly modello: string;
  /** Eseguito in ogni worktree nuovo, prima di avviare l'agente; vuoto = nessuno. */
  readonly comandoPreparazione: string;
  /** Note per chi lavora al progetto: restano in AI Lab, gli agenti non le leggono. */
  readonly note: string;
  readonly creatoIl: string;
  /** Le opzioni di Claude (variabili d'ambiente) che il progetto impone alle sue sessioni, sopra quelle di AI Lab. */
  readonly ambiente?: ValoriAmbiente;
}

export interface ImpostazioniProgetto {
  readonly nome: string;
  readonly agentePredefinito: IdAgente;
  readonly modello: string;
  readonly doveLavorano: DoveLavorano;
  readonly comandoPreparazione: string;
  readonly note: string;
}

/** Un progetto è un repository con i suoi worktree; una cartella senza Git è ammessa e resta senza worktree. */
export class Progetto {
  private constructor(readonly dati: DatiProgetto) {}

  static nuovo(id: string, nome: string, cartella: string, haGit: boolean, creatoIl: string): Progetto {
    return new Progetto({ id, nome, cartella, haGit, agentePredefinito: 'claude', doveLavorano: 'principale', modello: '', comandoPreparazione: '', note: '', creatoIl });
  }

  static ricostruisci(dati: DatiProgetto): Progetto {
    return new Progetto(dati);
  }

  get id(): string { return this.dati.id; }
  get nome(): string { return this.dati.nome; }
  get cartella(): string { return this.dati.cartella; }

  /** I valori arrivano già normalizzati dalla policy delle opzioni di Claude. */
  conAmbiente(ambiente: ValoriAmbiente): Progetto {
    return new Progetto({ ...this.dati, ambiente });
  }

  /** Le impostazioni arrivano già normalizzate dalle policy; cartella, Git e data di creazione non cambiano. */
  conImpostazioni(i: ImpostazioniProgetto): Progetto {
    // Senza Git non ci sono worktree: le sessioni lavorano per forza nella cartella del progetto.
    return new Progetto({ ...this.dati, ...i, doveLavorano: this.dati.haGit ? i.doveLavorano : 'principale' });
  }
}
