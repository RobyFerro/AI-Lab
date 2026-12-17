import { describe, expect, it } from 'vitest';
import { definizioniHandler } from '../../src/application/ApplicationRegistration';

const richieste = import.meta.glob<Record<string, { tipo?: unknown }>>('../../src/application/**/*{Command,Query}.ts', { eager: true });

describe('Mediator', () => {
  it('Ogni richiesta ha esattamente un handler registrato', () => {
    const tipi = Object.values(richieste).flatMap((m) => Object.values(m).map((c) => c.tipo)).filter((t): t is string => typeof t === 'string');
    const registrati = definizioniHandler().map((d) => d.tipo);
    expect(tipi.length).toBeGreaterThan(0);
    expect([...registrati].sort()).toEqual([...tipi].sort());
    expect(new Set(registrati).size).toBe(registrati.length);
  });
});
