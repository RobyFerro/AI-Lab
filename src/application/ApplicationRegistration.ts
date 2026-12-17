import type { DefinizioneHandler } from './Common/Cqrs/Request';
import { MediatorInterno, type Mediator } from './Common/Cqrs/Mediator';
import type { Porte } from './Porte';

const moduli = import.meta.glob<{ definizione: DefinizioneHandler }>('./**/*Handler.ts', { eager: true });

/** Gli handler si registrano da soli: basta un file *Handler.ts che esporti definizione. */
export function definizioniHandler(): DefinizioneHandler[] {
  return Object.values(moduli).map((m) => m.definizione);
}

export function creaMediator(porte: Porte): Mediator {
  return new MediatorInterno(definizioniHandler(), porte);
}
