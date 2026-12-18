import { app } from 'electron';
import i18next, { type TOptions } from 'i18next';
import type { Preferenze } from '../../application/Preferenze/PreferenzeCorrenti';
import { linguaEffettiva } from '../../application/Preferenze/LinguaEffettiva';
import { AREA_PREDEFINITA, LINGUE_DISPONIBILI, RIFERIMENTO, RISERVA, RISORSE } from '../contracts/lingue/lingue';
import type { PreferenzeDto } from '../contracts/api';

// I testi che scrive il processo principale (notifiche, finestre di Windows, errori), con gli stessi cataloghi del renderer.
const i18n = i18next.createInstance();
void i18n.init({
  resources: RISORSE,
  lng: RIFERIMENTO,
  fallbackLng: RIFERIMENTO,
  defaultNS: AREA_PREDEFINITA,
  ns: Object.keys(RISORSE[RIFERIMENTO] ?? {}),
  initAsync: false,
  interpolation: { escapeValue: false },
  returnNull: false,
});

export function t(chiave: string, parametri: Record<string, unknown> = {}): string {
  return i18n.t(chiave, parametri as TOptions);
}

export function linguaCorrente(): string {
  return i18n.language;
}

/** Le preferenze per il renderer, con la lingua effettiva; il processo principale passa alla stessa lingua. */
export function preferenzeDto(p: Preferenze): PreferenzeDto {
  const lingua = linguaEffettiva(p.lingua, LINGUE_DISPONIBILI, app.getPreferredSystemLanguages(), RISERVA);
  if (lingua !== i18n.language) void i18n.changeLanguage(lingua);
  return { ...p, linguaEffettiva: lingua };
}
