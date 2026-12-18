import { describe, expect, it } from 'vitest';
import { LINGUE_DISPONIBILI, RIFERIMENTO, RISORSE, type Catalogo } from '../../src/presentation/contracts/lingue/lingue';

// Le forme plurali di i18next (chiave_one, chiave_other…) cambiano da lingua a lingua: si confronta la chiave di base.
const PLURALI = /_(zero|one|two|few|many|other)$/;

function voci(c: Catalogo, prima = ''): [string, string][] {
  return Object.entries(c).flatMap(([k, v]) => (typeof v === 'string' ? [[prima + k, v] as [string, string]] : voci(v, prima + k + '.')));
}
const base = (k: string) => k.replace(PLURALI, '');
const parametri = (s: string) => [...s.matchAll(/{{\s*([\w.]+)\s*}}/g)].map((m) => m[1]!).sort();

describe('Cataloghi delle lingue', () => {
  it('Ci sono la lingua di riferimento e almeno un altra', () => {
    expect(LINGUE_DISPONIBILI).toContain(RIFERIMENTO);
    expect(LINGUE_DISPONIBILI.length).toBeGreaterThan(1);
  });

  for (const lingua of LINGUE_DISPONIBILI.filter((l) => l !== RIFERIMENTO)) {
    it(`${lingua}: stesse aree, stesse chiavi e stessi parametri della lingua di riferimento`, () => {
      const rif = RISORSE[RIFERIMENTO]!, alt = RISORSE[lingua]!;
      expect(Object.keys(alt).sort()).toEqual(Object.keys(rif).sort());
      for (const area of Object.keys(rif)) {
        const r = voci(rif[area]!), a = voci(alt[area]!);
        expect([...new Set(a.map(([k]) => base(k)))].sort(), area).toEqual([...new Set(r.map(([k]) => base(k)))].sort());
        const parR = new Map<string, string>(), parA = new Map<string, string>();
        for (const [k, v] of r) parR.set(base(k), parametri(v).join(','));
        for (const [k, v] of a) parA.set(base(k), parametri(v).join(','));
        for (const [k, p] of parR) expect(`${area}:${k} → ${parA.get(k)}`).toBe(`${area}:${k} → ${p}`);
      }
    });
  }

  it('Nessun testo vuoto', () => {
    const vuoti = LINGUE_DISPONIBILI.flatMap((l) => Object.entries(RISORSE[l]!).flatMap(([area, c]) => voci(c).filter(([, v]) => !v.trim()).map(([k]) => `${l}/${area}:${k}`)));
    expect(vuoti).toEqual([]);
  });
});
