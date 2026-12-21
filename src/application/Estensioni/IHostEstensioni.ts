/** Un'estensione pronta da eseguire: valida, compatibile, accesa e confermata dall'utente. */
export interface EstensioneDaAvviare {
  readonly id: string;
  readonly versione: string;
  readonly cartella: string;
  /** Il percorso completo del file da eseguire. */
  readonly principale: string;
  /** Parte appena il processo delle estensioni è pronto (onStartupFinished o *). */
  readonly allAvvio: boolean;
  /** I comandi che la avviano, se non è ancora partita. */
  readonly comandi: readonly string[];
}

/** Come sta un'estensione dentro il processo delle estensioni. */
export interface StatoNelHost {
  /** attiva: activate è finita; in-attesa: aspetta un comando che la avvii; errore: non è partita o il processo è caduto. */
  readonly stato: 'attiva' | 'in-attesa' | 'errore';
  readonly motivo: string;
}

/** Il processo separato che esegue il codice delle estensioni. */
export interface IHostEstensioni {
  /** Vero quando AI Lab è partito senza estensioni (ADE_SENZA_ESTENSIONI=1). */
  readonly spento: boolean;
  /** La versione di AI Lab, cioè quella dell'API che il processo offre alle estensioni. */
  readonly versioneApp: string;
  /** Ferma le estensioni in esecuzione e riparte con queste. */
  avvia(estensioni: readonly EstensioneDaAvviare[]): void;
  statoDi(id: string): StatoNelHost | undefined;
}
