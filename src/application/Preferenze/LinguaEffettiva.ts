import { risolviLingua, type Lingua, type SceltaLingua } from '../../domain/Preferenze/Policies/Lingua';

export type { Lingua, SceltaLingua };

/** La lingua dell'interfaccia fra quelle disponibili, data la scelta e le lingue preferite del sistema. */
export function linguaEffettiva(scelta: SceltaLingua, disponibili: readonly Lingua[], preferiteDelSistema: readonly string[], riserva: Lingua): Lingua {
  return risolviLingua(scelta, disponibili, preferiteDelSistema, riserva);
}
