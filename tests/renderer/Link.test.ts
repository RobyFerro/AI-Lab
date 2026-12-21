import { describe, expect, it } from 'vitest';
import { bersaglioFile, eCodiceFile } from '../../src/renderer/linkFile';
import { finisciUrl, pezziConLink } from '../../src/renderer/linkWeb';

describe('Link a file scritti da Claude', () => {
  const cartella = 'C:\\Lavoro\\progetto';

  it('Relativi alla cartella della sessione, con la riga in tutte le forme', () => {
    expect(bersaglioFile('src/a.ts', cartella)).toEqual({ percorso: 'src/a.ts' });
    expect(bersaglioFile('src/a.ts:12', cartella)).toEqual({ percorso: 'src/a.ts', riga: 12 });
    expect(bersaglioFile('src/a.ts:12:5', cartella)).toEqual({ percorso: 'src/a.ts', riga: 12 });
    expect(bersaglioFile('./src/a.ts#L40', cartella)).toEqual({ percorso: 'src/a.ts', riga: 40 });
    expect(bersaglioFile('src/a.ts#L40-L52', cartella)).toEqual({ percorso: 'src/a.ts', riga: 40 });
    expect(bersaglioFile('src\\sotto\\..\\b.ts', cartella)).toEqual({ percorso: 'src/b.ts' });
    expect(bersaglioFile('docs/Il%20piano.md', cartella)).toEqual({ percorso: 'docs/Il piano.md' });
    // Un nome solo, con la riga: ha la forma di uno schema («LEGGIMI.md:»), ma è un file.
    expect(bersaglioFile('LEGGIMI.md:1', cartella)).toEqual({ percorso: 'LEGGIMI.md', riga: 1 });
    expect(bersaglioFile('main.ts:12:5', cartella)).toEqual({ percorso: 'main.ts', riga: 12 });
  });

  it('Assoluti solo dentro la cartella; «C:» è un\u2019unità disco, non uno schema', () => {
    expect(bersaglioFile('C:/Lavoro/progetto/src/a.ts:7', cartella)).toEqual({ percorso: 'src/a.ts', riga: 7 });
    expect(bersaglioFile('c:%5CLavoro%5Cprogetto%5CREADME.md', cartella)).toEqual({ percorso: 'README.md' });
    expect(bersaglioFile('C:/Altro/segreti.txt', cartella)).toBeNull();
    expect(bersaglioFile('C:/Lavoro/progetto-bis/a.ts', cartella)).toBeNull();
  });

  it('Non sono file: schemi, ancore, uscite dalla cartella', () => {
    for (const x of ['https://example.com/a.ts', 'mailto:a@b.c', 'javascript:alert(1)', '#titolo', '../fuori.ts', '', 'vscode://file/x']) expect(bersaglioFile(x, cartella)).toBeNull();
  });

  it('Percorsi fra apici inversi: sì i file, no le proprietà e i numeri', () => {
    for (const x of ['main.ts', 'src/renderer/App.svelte:42', 'C:\\repo\\README.md', '.github/workflows/ci.yml', 'package.json']) expect(eCodiceFile(x)).toBe(true);
    for (const x of ['ui.destro', 'm.usage', '0.3.2', 'v1.2', 'npm run build', 'a.ts b.ts', '']) expect(eCodiceFile(x)).toBe(false);
  });
});

describe('Indirizzi web nel testo semplice', () => {
  it('La punteggiatura in fondo non fa parte dell\u2019indirizzo; le parentesi sì, se si chiudono dentro', () => {
    expect(finisciUrl('https://example.com/a).')).toBe('https://example.com/a');
    expect(finisciUrl('https://it.wikipedia.org/wiki/Faro_(edificio)')).toBe('https://it.wikipedia.org/wiki/Faro_(edificio)');
    expect(finisciUrl('https://example.com/?q=1,')).toBe('https://example.com/?q=1');
  });

  it('Il testo resta intero: pezzi semplici e indirizzi, nell\u2019ordine', () => {
    const t = 'Server su http://localhost:5173/ (vedi https://example.com/doc).\nFine';
    const p = pezziConLink(t);
    expect(p.map((x) => x.testo).join('')).toBe(t);
    expect(p.filter((x) => x.url).map((x) => x.url)).toEqual(['http://localhost:5173/', 'https://example.com/doc']);
    expect(pezziConLink('niente link qui')).toEqual([{ testo: 'niente link qui' }]);
    expect(pezziConLink('file:///C:/x e javascript:alert(1)').some((x) => x.url)).toBe(false);
  });
});
