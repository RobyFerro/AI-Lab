import { describe, expect, it } from 'vitest';
import { colora, linguaDelFile } from '../../src/renderer/evidenzia';

describe('Evidenziazione', () => {
  it('Riconosce la lingua dal nome del file', () => {
    expect([linguaDelFile('src/App.svelte'), linguaDelFile('a\\b\\Program.cs'), linguaDelFile('Dockerfile'), linguaDelFile('leggimi.txt'), linguaDelFile('Makefile')]).toEqual(['svelte', 'cs', 'dockerfile', undefined, undefined]);
  });
  it('Colora una riga per riga, senza perdere testo', async () => {
    const testo = 'const x = 1; // nota\nfunction f() { return "ciao"; }';
    const r = await colora(testo, 'a.ts');
    expect(r?.length).toBe(2);
    expect(r?.map((riga) => riga.map((p) => p.testo).join(''))).toEqual(testo.split('\n'));
    expect(new Set(r?.flat().map((p) => p.colore)).size).toBeGreaterThan(2);
  });
  it('Lingua sconosciuta o testo troppo lungo: testo semplice', async () => {
    expect(await colora('ciao', 'leggimi.txt')).toBeUndefined();
    expect(await colora('x\n'.repeat(9000), 'a.ts')).toBeUndefined();
  });
});
