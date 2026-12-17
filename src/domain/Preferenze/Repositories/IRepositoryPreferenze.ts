import type { ChiavePreferenza } from '../Policies/Preferenze';

/** Valori che AI Lab tiene fra le preferenze ma che non passano da ImpostaPreferenza (hanno un caso d'uso proprio). */
export type ChiaveInterna = 'ambiente.claude';

export interface IRepositoryPreferenze {
  /** Solo le preferenze salvate; le altre valgono il predefinito. */
  leggi(): Readonly<Record<string, string>>;
  /** Valore vuoto: dimentica la preferenza (torna al predefinito). */
  imposta(chiave: ChiavePreferenza | ChiaveInterna, valore: string): void;
}
