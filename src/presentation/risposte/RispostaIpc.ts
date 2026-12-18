import type { Result } from '../../application/Common/Results/Result';
import type { RispostaIpc } from '../contracts/api';
import { t } from '../lingua/i18n';
import { erroreTradotto } from '../lingua/Testi';

/** L'unico punto in cui un esito diventa risposta per il renderer: l'errore arriva nella lingua in uso. */
export function aRispostaIpc<T, D = T>(esito: Result<T>, verso: (v: T) => D = (v) => v as unknown as D): RispostaIpc<D> {
  if (esito.ok) return { ok: true, valore: verso(esito.value) };
  return { ok: false, errore: erroreTradotto(t, esito.error) };
}
