import { describe, expect, it } from 'vitest';
import { disegnaGrafo } from '../../src/domain/Versioni/Policies/Grafo';

describe('Grafo dei commit', () => {
  it('Una storia lineare sta tutta in una colonna', () => {
    const r = disegnaGrafo([{ hash: 'c', genitori: ['b'] }, { hash: 'b', genitori: ['a'] }, { hash: 'a', genitori: [] }]);
    expect(r.map((x) => x.colonna)).toEqual([0, 0, 0]);
    expect(r[0]!.sopra).toEqual([]);
    expect(r[2]!.sotto).toEqual([]);
  });
  it('Un merge apre una seconda colonna che si richiude sul punto di partenza', () => {
    // m = merge di f (ramo) in d; f e d partono entrambi da a.
    const r = disegnaGrafo([
      { hash: 'm', genitori: ['d', 'f'] },
      { hash: 'f', genitori: ['a'] },
      { hash: 'd', genitori: ['a'] },
      { hash: 'a', genitori: [] },
    ]);
    expect(r.map((x) => x.colonna)).toEqual([0, 1, 0, 0]);
    expect(r[0]!.sotto).toEqual([{ da: 0, a: 0 }, { da: 0, a: 1 }]);
    // Su «a» arrivano entrambe le corsie: la seconda converge nella prima.
    expect(r[3]!.sopra).toEqual([{ da: 0, a: 0 }, { da: 1, a: 0 }]);
    expect(Math.max(...r.map((x) => x.larghezza))).toBe(2);
  });
  it('Due punte di ramo senza figli in vista stanno in colonne diverse', () => {
    const r = disegnaGrafo([{ hash: 'x', genitori: ['a'] }, { hash: 'y', genitori: ['a'] }, { hash: 'a', genitori: [] }]);
    expect(r.map((x) => x.colonna)).toEqual([0, 1, 0]);
  });
});
