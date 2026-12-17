import type { Result } from '../../application/Common/Results/Result';
import type { RispostaIpc } from '../contracts/api';

/** L'unico punto in cui un esito diventa risposta per il renderer. */
export function aRispostaIpc<T, D = T>(esito: Result<T>, verso: (v: T) => D = (v) => v as unknown as D): RispostaIpc<D> {
  if (esito.ok) return { ok: true, valore: verso(esito.value) };
  const e = esito.error;
  return { ok: false, errore: e.description === undefined ? { codice: e.code, messaggio: e.message } : { codice: e.code, messaggio: e.message, descrizione: e.description } };
}
