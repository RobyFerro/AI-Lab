import type { ErrorType } from './ErrorType';

/** Un fallimento atteso. Il codice è stabile e mai riusato: ognuno ha una riga in ERROR_CODES.md. */
export interface AppError {
  readonly code: string;
  readonly key: string;
  readonly message: string;
  readonly type: ErrorType;
  readonly description?: string;
}

export function appError(code: string, key: string, message: string, type: ErrorType, description?: string): AppError {
  return description === undefined ? { code, key, message, type } : { code, key, message, type, description };
}
