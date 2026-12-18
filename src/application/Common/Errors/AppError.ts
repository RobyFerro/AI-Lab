import type { TestoCodificato } from '../../../domain/Shared/TestoCodificato';
import type { ErrorType } from './ErrorType';

/**
 * I valori che il messaggio inserisce: la presentation li usa per tradurlo (area «errori», una voce per codice).
 * Un TestoCodificato è a sua volta un testo da tradurre, cercato sotto la voce del codice, alla chiave del parametro.
 */
export type ParametriErrore = Readonly<Record<string, string | number | TestoCodificato>>;

/** Un fallimento atteso. Il codice è stabile e mai riusato: ognuno ha una riga in ERROR_CODES.md. Il messaggio è il testo italiano di riferimento. */
export interface AppError {
  readonly code: string;
  readonly key: string;
  readonly message: string;
  readonly type: ErrorType;
  readonly description?: string;
  readonly params?: ParametriErrore;
}

export function appError(code: string, key: string, message: string, type: ErrorType, description?: string, params?: ParametriErrore): AppError {
  return {
    code, key, message, type,
    ...(description === undefined ? {} : { description }),
    ...(params === undefined ? {} : { params }),
  };
}
