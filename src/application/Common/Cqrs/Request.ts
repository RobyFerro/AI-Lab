import type { Porte } from '../../Porte';

/** Una richiesta: il campo tipo la lega al suo handler. */
export interface Request<TResponse> {
  readonly tipo: string;
  /** Solo per il compilatore: non si valorizza mai. */
  readonly __risposta?: TResponse;
}

export type Query<TResponse> = Request<TResponse>;
export type Command<TResponse> = Request<TResponse>;

export interface RequestHandler<TRequest extends Request<TResponse>, TResponse> {
  handle(request: TRequest): Promise<TResponse>;
}

/** Ciò che ogni file *Handler.ts esporta come definizione: il mediator li trova da solo. */
export interface DefinizioneHandler {
  readonly tipo: string;
  readonly crea: (porte: Porte) => RequestHandler<Request<unknown>, unknown>;
}

export function definisciHandler<TRequest extends Request<TResponse>, TResponse>(
  tipo: string,
  crea: (porte: Porte) => RequestHandler<TRequest, TResponse>,
): DefinizioneHandler {
  return { tipo, crea: crea as unknown as DefinizioneHandler['crea'] };
}
