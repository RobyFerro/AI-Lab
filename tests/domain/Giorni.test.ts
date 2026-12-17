import { describe, expect, it } from 'vitest';
import { ultimiGiorni } from '../../src/domain/Consumi/Policies/Giorni';

describe('Ultimi giorni', () => {
  it('Attraversano la fine del mese e dell anno, dal più vecchio', () => {
    expect(ultimiGiorni('2027-01-02', 4)).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
  });
});
