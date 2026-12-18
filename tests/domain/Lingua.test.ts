import { describe, expect, it } from 'vitest';
import { risolviLingua } from '../../src/domain/Preferenze/Policies/Lingua';
import { preferenzeDa, validaPreferenza } from '../../src/domain/Preferenze/Policies/Preferenze';

const DISPONIBILI = ['it', 'en'];

describe('Lingua', () => {
  it('Una lingua scelta e disponibile vale così com è', () => {
    expect(risolviLingua('it', DISPONIBILI, ['en-US'], 'en')).toBe('it');
    expect(risolviLingua('en', DISPONIBILI, ['it-IT'], 'en')).toBe('en');
  });
  it('Con «sistema» vale la prima lingua preferita disponibile', () => {
    expect(risolviLingua('sistema', DISPONIBILI, ['it-IT', 'en-US'], 'en')).toBe('it');
    expect(risolviLingua('sistema', DISPONIBILI, ['de-DE', 'it-CH', 'en-US'], 'en')).toBe('it');
    expect(risolviLingua('sistema', DISPONIBILI, ['EN_gb'], 'en')).toBe('en');
  });
  it('Una lingua non disponibile, scelta o di sistema, porta alla riserva', () => {
    expect(risolviLingua('sistema', DISPONIBILI, ['fr-FR', 'de'], 'en')).toBe('en');
    expect(risolviLingua('sistema', DISPONIBILI, [], 'en')).toBe('en');
    expect(risolviLingua('fr', DISPONIBILI, ['fr-FR'], 'en')).toBe('en');
  });
  it('La preferenza ammette sistema o un codice di lingua; senza niente vale sistema', () => {
    expect(validaPreferenza('lingua', 'en')).toEqual({ ok: true, valore: 'en' });
    expect(validaPreferenza('lingua', 'sistema')).toEqual({ ok: true, valore: 'sistema' });
    expect(validaPreferenza('lingua', 'English').ok).toBe(false);
    expect(preferenzeDa({}).lingua).toBe('sistema');
    expect(preferenzeDa({ lingua: 'de' }).lingua).toBe('de');
    expect(preferenzeDa({ lingua: 'x y' }).lingua).toBe('sistema');
  });
});
