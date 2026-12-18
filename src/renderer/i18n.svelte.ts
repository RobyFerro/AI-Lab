import i18next, { type TOptions } from 'i18next';
import { AREA_PREDEFINITA, RIFERIMENTO, RISORSE } from '../presentation/contracts/lingue/lingue';

// I testi dell'interfaccia: i18next sui cataloghi di contracts/lingue. La lingua cambia senza riavvio:
// t() legge lo stato della lingua, così ciò che lo usa nei template si ridisegna al cambio.
const i18n = i18next.createInstance();
void i18n.init({
  resources: RISORSE,
  lng: window.ade.sistema.linguaIniziale,
  fallbackLng: RIFERIMENTO,
  defaultNS: AREA_PREDEFINITA,
  ns: Object.keys(RISORSE[RIFERIMENTO] ?? {}),
  initAsync: false,
  interpolation: { escapeValue: false },
  returnNull: false,
});

const stato = $state({ lingua: i18n.language });
document.documentElement.lang = stato.lingua;

/** Il testo di una chiave («area:chiave.sotto», o «chiave» nell'area comune), con parametri e plurali (count). */
export function t(chiave: string, parametri: Record<string, unknown> = {}): string {
  void stato.lingua;
  return i18n.t(chiave, parametri as TOptions);
}

/**
 * Il testo di una chiave diviso nei punti dei parametri indicati, per dar loro uno stile proprio nel markup
 * (un ramo in monospazio, un numero in grassetto) senza fissare l'ordine delle parole.
 */
export function tPezzi(chiave: string, parametri: Record<string, unknown>, segnaposti: string[]): { testo: string; segnaposto?: string }[] {
  const p: Record<string, unknown> = { ...parametri };
  for (const n of segnaposti) p[n] = '\x01' + n + '\x01';
  return t(chiave, p).split('\x01').map((x, i) => (i % 2 ? { testo: String(parametri[x] ?? ''), segnaposto: x } : { testo: x }));
}

/** La lingua in uso (codice ISO 639). */
export function lingua(): string {
  return stato.lingua;
}

/** Il codice per Intl (date, numeri): la lingua in uso. */
export function locale(): string {
  return stato.lingua;
}

export function impostaLingua(codice: string): void {
  if (codice === stato.lingua) return;
  void i18n.changeLanguage(codice);
  stato.lingua = codice;
  document.documentElement.lang = codice;
}
