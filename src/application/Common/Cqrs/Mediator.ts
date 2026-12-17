import type { DefinizioneHandler, Request, RequestHandler } from './Request';
import type { Porte } from '../../Porte';

export interface Mediator {
  invia<T>(richiesta: Request<T>): Promise<T>;
}

export class MediatorInterno implements Mediator {
  private readonly handler = new Map<string, RequestHandler<Request<unknown>, unknown>>();

  constructor(definizioni: readonly DefinizioneHandler[], porte: Porte) {
    for (const d of definizioni) {
      if (this.handler.has(d.tipo)) throw new Error(`Due handler per la richiesta «${d.tipo}».`);
      this.handler.set(d.tipo, d.crea(porte));
    }
  }

  invia<T>(richiesta: Request<T>): Promise<T> {
    const h = this.handler.get(richiesta.tipo);
    if (!h) throw new Error(`Nessun handler per la richiesta «${richiesta.tipo}».`);
    return h.handle(richiesta) as Promise<T>;
  }
}
