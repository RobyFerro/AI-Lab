// I testi dell'interfaccia, nel formato JSON v4 di i18next: una cartella per lingua (codice ISO 639),
// un file per area (namespace). Aggiungere una lingua = aggiungere una cartella con gli stessi file.
// L'italiano è la lingua di riferimento: le altre hanno le sue stesse chiavi (lo controlla tests/lingue).

export type Catalogo = { readonly [chiave: string]: string | Catalogo };

const file = import.meta.glob<Catalogo>('./*/*.json', { eager: true, import: 'default' });

/** Le risorse per i18next: lingua → area → testi. */
export const RISORSE: Record<string, Record<string, Catalogo>> = {};
for (const [percorso, catalogo] of Object.entries(file)) {
  const [, lingua, area] = /^\.\/([a-z]{2,3})\/([\w-]+)\.json$/.exec(percorso) ?? [];
  if (lingua && area) (RISORSE[lingua] ??= {})[area] = catalogo;
}

/** La lingua di riferimento: ha tutte le chiavi, e ci si torna per quelle che mancano altrove. */
export const RIFERIMENTO = 'it';
/** La lingua quando né la scelta né il sistema indicano una lingua disponibile. */
export const RISERVA = 'en';
/** L'area dei testi comuni, usata quando una chiave non ne nomina un'altra. */
export const AREA_PREDEFINITA = 'comune';

export const LINGUE_DISPONIBILI: readonly string[] = Object.keys(RISORSE).sort();

/** Il nome di ogni lingua scritto in quella lingua («Italiano», «English»), per la scelta nelle impostazioni. */
export function nomeLingua(lingua: string): string {
  const n = RISORSE[lingua]?.[AREA_PREDEFINITA]?.['nomeLingua'];
  return typeof n === 'string' ? n : lingua;
}
