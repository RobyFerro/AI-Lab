/** Ciò che un agente ha consumato in una conversazione, già letto dal suo registro. */
export interface Consumi {
  readonly modello: string | null;
  readonly inizio: string | null;
  readonly ultimo: string | null;
  readonly turni: number;
  readonly ingresso: number;
  readonly uscita: number;
  readonly cacheLetta: number;
  readonly cacheScritta: number;
  /** Token di contesto dell'ultima risposta (ingresso + cache): quanto della finestra è occupato. */
  readonly contesto: number;
  /** Token (ingresso + uscita + cache) di ogni turno, in ordine. */
  readonly perTurno: readonly number[];
  /** Millisecondi fra la richiesta e l'ultima risposta di ogni turno. */
  readonly durataTurni: readonly number[];
  readonly azioni: readonly { readonly ora: string; readonly strumento: string; readonly dettaglio: string }[];
  /** I file che l'agente ha scritto o modificato (percorsi come li ha scritti lui). */
  readonly fileToccati: readonly string[];
  /** Hash (anche abbreviati) dei commit riusciti con \`git commit\` lanciato dall'agente. */
  readonly commitFatti: readonly string[];
  /** Subagent e agenti dei workflow che hanno lavorato, e i loro token (già compresi nei totali). */
  readonly subagenti: { readonly numero: number; readonly token: number };
  /** Solo la parte di oggi (giorno locale indicato nella richiesta). */
  readonly oggi: Giornata;
  /** Le stesse misure di «oggi», per ogni giorno locale (aaaa-mm-gg) in cui la conversazione ha lavorato. */
  readonly perGiorno: Readonly<Record<string, Giornata>>;
}

export interface Giornata { readonly token: number; readonly durata: number; readonly turni: number; readonly cacheLetta: number }

export interface ILettoreConsumi {
  /** undefined: l'agente non tiene un registro leggibile, o la conversazione non ha ancora un registro. */
  leggi(agente: string, idConversazione: string, giorno: string): Promise<Consumi | undefined>;
  /** L'agente conserva ancora la conversazione? undefined: non si sa (l'agente non tiene un registro leggibile). */
  esisteConversazione(agente: string, idConversazione: string): Promise<boolean | undefined>;
}
