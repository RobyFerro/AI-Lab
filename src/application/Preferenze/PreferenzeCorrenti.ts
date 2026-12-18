import { percorsoScelto, preferenzeDa, type Preferenze } from '../../domain/Preferenze/Policies/Preferenze';
import type { Porte } from '../Porte';

export type { Preferenze };

/** Le preferenze effettive, lette dove servono (avvio, rilevamento, notifiche). */
export function preferenzeCorrenti(p: Porte): Preferenze {
  return preferenzeDa(p.repositoryPreferenze.leggi());
}

/**
 * Il programma scelto per un agente, se il file c'è ancora. Undefined: si cerca nel PATH.
 * Una sola regola per avvio e rilevamento, così dicono sempre la stessa cosa.
 */
export function programmaScelto(p: Porte, preferenze: Preferenze, agente: string): string | undefined {
  const percorso = percorsoScelto(preferenze, agente);
  return percorso && p.ispettoreCartelle.fileEsistente(percorso) ? percorso : undefined;
}
