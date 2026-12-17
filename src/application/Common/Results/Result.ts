import type { AppError } from '../Errors/AppError';

export type Result<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: AppError };

export const Result = {
  success<T>(value: T): Result<T> { return { ok: true, value }; },
  failure<T>(error: AppError): Result<T> { return { ok: false, error }; },
};
