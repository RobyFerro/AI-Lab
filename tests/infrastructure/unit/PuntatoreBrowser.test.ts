import { describe, expect, it } from 'vitest';
import { CURVA_X, CURVA_Y, curva, doveSta, inViaggio, type Volo } from '../../../src/presentation/browser/Volo';

describe('Il viaggio del puntatore dell agente', () => {
  const volo: Volo = { da: { x: 400, y: 500 }, a: { x: 100, y: 100 }, inizio: 1000, ms: 200 };

  it('La curva parte da zero, arriva a uno e non torna mai indietro', () => {
    for (const c of [CURVA_X, CURVA_Y]) {
      expect(curva(c, 0)).toBe(0);
      expect(curva(c, 1)).toBe(1);
      expect(curva(c, -3)).toBe(0);
      expect(curva(c, 7)).toBe(1);
      let prima = 0;
      for (let u = 0.05; u < 1; u += 0.05) {
        const v = curva(c, u);
        expect(v).toBeGreaterThanOrEqual(prima);
        expect(v).toBeLessThanOrEqual(1);
        prima = v;
      }
    }
  });

  it('La curva segue quella del foglio di stile: a metà tempo la lineare è a metà strada', () => {
    expect(curva([0.25, 0.25, 0.75, 0.75], 0.5)).toBeCloseTo(0.5, 3);
    expect(curva([0.3, 0.3, 0.6, 0.6], 0.2)).toBeCloseTo(0.2, 3);
  });

  it('In orizzontale parte prima che in verticale: il tragitto è un arco', () => {
    expect(curva(CURVA_X, 0.25)).toBeGreaterThan(curva(CURVA_Y, 0.25));
  });

  it('All inizio è alla partenza, alla fine è arrivato, in mezzo è per strada', () => {
    expect(doveSta(volo, 1000)).toEqual({ x: 400, y: 500 });
    expect(doveSta(volo, 1200)).toEqual({ x: 100, y: 100 });
    expect(doveSta(volo, 5000)).toEqual({ x: 100, y: 100 });
    const mezzo = doveSta(volo, 1100);
    expect(mezzo.x).toBeGreaterThan(100);
    expect(mezzo.x).toBeLessThan(400);
    expect(mezzo.y).toBeGreaterThan(100);
    expect(mezzo.y).toBeLessThan(500);
  });

  it('Un viaggio senza durata è già arrivato', () => {
    expect(doveSta({ ...volo, ms: 0 }, 1000)).toEqual({ x: 100, y: 100 });
    expect(inViaggio({ ...volo, ms: 0 }, 1000)).toBe(false);
  });

  it('Sa se il viaggio è ancora in corso', () => {
    expect(inViaggio(volo, 1100)).toBe(true);
    expect(inViaggio(volo, 1200)).toBe(false);
  });
});
