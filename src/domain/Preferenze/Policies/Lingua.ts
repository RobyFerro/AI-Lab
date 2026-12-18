/** Una lingua dell'interfaccia: codice ISO 639 di due o tre lettere minuscole («it», «en»). */
export type Lingua = string;

/** Cosa sceglie l'utente: una lingua, oppure quella del sistema. */
export type SceltaLingua = 'sistema' | Lingua;

const CODICE = /^[a-z]{2,3}$/;

export function eSceltaLingua(valore: string): valore is SceltaLingua {
  return valore === 'sistema' || CODICE.test(valore);
}

/**
 * La lingua effettiva fra quelle disponibili. Una lingua scelta e disponibile vale così com'è.
 * Altrimenti vale la prima lingua preferita del sistema che è disponibile (tag BCP 47 come «it-IT»,
 * in ordine di preferenza), e se nessuna lo è la lingua di riserva.
 */
export function risolviLingua(scelta: SceltaLingua, disponibili: readonly Lingua[], preferiteDelSistema: readonly string[], riserva: Lingua): Lingua {
  if (scelta !== 'sistema' && disponibili.includes(scelta)) return scelta;
  for (const tag of preferiteDelSistema) {
    const base = tag.trim().toLowerCase().split(/[-_]/)[0] ?? '';
    if (disponibili.includes(base)) return base;
  }
  return riserva;
}
