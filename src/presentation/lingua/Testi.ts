import type { AppError } from '../../application/Common/Errors/AppError';
import type { TestoCodificato } from '../../application/Common/TestoCodificato';
import type { ErroreDto } from '../contracts/api';

// Dai codici ai testi nella lingua in uso. Funzioni pure: ricevono la t() di i18next, così si provano senza Electron.
// Quando una chiave manca nei cataloghi vale il testo italiano scritto nel codice.

export type Traduttore = (chiave: string, parametri?: Record<string, unknown>) => string;

const ASSENTE = 'ailab:testo-assente';

/** Il testo della chiave, o undefined se nessun catalogo (nemmeno l'italiano) la conosce. */
export function seEsiste(t: Traduttore, chiave: string, parametri: Readonly<Record<string, unknown>> = {}): string | undefined {
  const r = t(chiave, { ...parametri, defaultValue: ASSENTE });
  return r === ASSENTE ? undefined : r;
}

/**
 * Un errore nella lingua in uso: area «errori», voce del codice, chiavi «messaggio» e «descrizione».
 * Un parametro codificato si traduce prima, alla chiave «<CODICE>.<parametro>.<codice del testo>».
 * Senza la chiave «descrizione» la descrizione resta com'è (è l'uscita di un programma).
 */
export function erroreTradotto(t: Traduttore, e: AppError): ErroreDto {
  const p: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(e.params ?? {}))
    p[k] = typeof v === 'object' ? (seEsiste(t, `errori:${e.code}.${k}.${v.codice}`, v.parametri) ?? v.testo) : v;
  const messaggio = seEsiste(t, `errori:${e.code}.messaggio`, p) ?? e.message;
  if (e.description === undefined) return { codice: e.code, messaggio };
  return { codice: e.code, messaggio, descrizione: seEsiste(t, `errori:${e.code}.descrizione`, p) ?? e.description };
}

/** Un testo nato nell'application o nell'infrastruttura (area «avvisi»). */
export function testoTradotto(t: Traduttore, x: TestoCodificato): string {
  return seEsiste(t, `avvisi:${x.codice}`, x.parametri) ?? x.testo;
}
