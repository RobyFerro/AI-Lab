import { describe, expect, it } from 'vitest';
import { colora } from '../../src/renderer/evidenzia';
import { coloriDelPezzo, comeRighe, conTratti, inRighe, trattiCambiati } from '../../src/renderer/modifiche';

const PEZZO = { daPrima: 4, daDopo: 4, premessa: '', righe: ['   y: number;', ' }', ' ', '-export function somma(a: number, b: number): number {', '-  const risultato = a + b;', '+export function somma(a: number, c: number): number {', '+  const risultato = a + c + 1;', '   return risultato;', ' }'] };

describe('Modifiche nella chat: righe, parole cambiate, colori', () => {
  it('Ogni riga ha il suo numero: quello di prima se è tolta, quello di dopo altrimenti', () => {
    const p = inRighe(PEZZO);
    expect(p.righe.map((r) => r.segno + r.numero)).toEqual([' 4', ' 5', ' 6', '-7', '-8', '+7', '+8', ' 9', ' 10']);
    expect(p.righe.map((r) => r.indice)).toEqual([0, 1, 2, 3, 4, 3, 4, 5, 6]);
    expect(p.vecchio.split('\n')[3]).toBe('export function somma(a: number, b: number): number {');
    expect(p.nuovo.split('\n')[4]).toBe('  const risultato = a + c + 1;');
    expect(p.nuovo.split('\n').length).toBe(7);
  });

  it('Senza numeri di riga le righe restano senza', () => {
    expect(inRighe({ daPrima: 0, daDopo: 0, premessa: '', righe: ['-a', '+b', ' c'] }).righe.map((r) => r.numero)).toEqual([0, 0, 0]);
  });

  it('Fra una riga tolta e la sua sostituta si segnano le parole cambiate', () => {
    const p = inRighe(PEZZO);
    const tratto = (i: number) => p.righe[i]!.tratti.map(([da, a]) => p.righe[i]!.testo.slice(da, a));
    expect([tratto(3), tratto(5), tratto(4), tratto(6)]).toEqual([['b'], ['c'], ['b'], ['c + 1']]);
    expect(p.righe[0]!.tratti).toEqual([]);
    // Righe troppo diverse, o in numero diverso: nessuna evidenza dentro la riga.
    expect(trattiCambiati('const a = 1;', 'return somma(x, y);')).toBeUndefined();
    expect(trattiCambiati('uguale', 'uguale')).toBeUndefined();
    expect(inRighe({ daPrima: 1, daDopo: 1, premessa: '', righe: ['-let a = 1;', '+let a = 2;', '+let b = 3;'] }).righe.every((r) => r.tratti.length === 0)).toBe(true);
  });

  it('I pezzi colorati si spezzano dove comincia e finisce un tratto cambiato', () => {
    const colorata = [{ testo: 'const ', colore: '#1' }, { testo: 'abc', colore: '#2' }, { testo: ' = 1;' }];
    expect(conTratti(colorata, 'const abc = 1;', [[7, 11]])).toEqual([{ testo: 'const ', colore: '#1' }, { testo: 'a', colore: '#2' }, { testo: 'bc', colore: '#2', forte: true }, { testo: ' =', forte: true }, { testo: ' 1;' }]);
    // Colori di un altro testo: la riga resta semplice.
    expect(conTratti(colorata, 'altro', [])).toEqual([{ testo: 'altro' }]);
    expect(conTratti(undefined, 'abc', [[1, 2]])).toEqual([{ testo: 'a' }, { testo: 'b', forte: true }, { testo: 'c' }]);
    expect(conTratti(undefined, '', [])).toEqual([]);
  });

  it('Ogni lato si colora per conto suo, e la premessa si scarta', async () => {
    const chiesti: string[] = [];
    const finto = async (testo: string) => { chiesti.push(testo); return testo.split('\n').map((r) => [{ testo: r, colore: '#' + r.length }]); };
    const p = inRighe({ daPrima: 6, daDopo: 6, premessa: '<script lang="ts">', righe: ['   function aumenta() {', '-    conta += passo;', '+    conta += passo * 2;', '   }'] });
    const colori = await coloriDelPezzo(p, 'Contatore.svelte', finto);
    expect(chiesti).toEqual(['<script lang="ts">\n  function aumenta() {\n    conta += passo * 2;\n  }', '<script lang="ts">\n  function aumenta() {\n    conta += passo;\n  }']);
    expect(colori.map((c) => c?.[0]?.testo)).toEqual(['  function aumenta() {', '    conta += passo;', '    conta += passo * 2;', '  }']);
  });

  it('Un pezzo preso dentro lo script di un componente Svelte si colora come codice, grazie alla premessa', async () => {
    const righe = ['   function aumenta() {', '-    conta += passo;', '+    conta += passo * 2;', '   }'];
    const colorati = async (premessa: string) => (await coloriDelPezzo(inRighe({ daPrima: 6, daDopo: 6, premessa, righe }), 'Contatore.svelte', colora)).map((r) => r?.map((x) => x.testo + '|' + x.colore));
    const [con, senza] = [await colorati('<script lang="ts">'), await colorati('')];
    // «function» è una parola chiave solo se la riga è letta come codice: da sola, dentro un componente, sarebbe testo della pagina.
    expect(con[0]).toEqual(expect.arrayContaining(['function|#569CD6', 'aumenta|#DCDCAA']));
    expect(senza[0]).not.toContain('function|#569CD6');
    expect(con).toHaveLength(4);
    const stile = await coloriDelPezzo(inRighe({ daPrima: 16, daDopo: 16, premessa: '<style>', righe: ['-  .tasto { padding: 4px 10px; }', '+  .tasto { padding: 6px 10px; }'] }), 'Contatore.svelte', colora);
    expect(stile[1]!.map((x) => x.testo + '|' + x.colore)).toEqual(expect.arrayContaining(['padding|#9CDCFE', '6px|#B5CEA8']));
    const ts = await coloriDelPezzo(inRighe(PEZZO), 'esempio.ts', colora);
    expect(ts[3]!.map((x) => x.testo).join('')).toBe('export function somma(a: number, b: number): number {');
    expect(new Set(ts[3]!.map((x) => x.colore)).size).toBeGreaterThan(2);
  }, 30000);

  it('Un file scritto è un pezzo solo, numerato da uno', () => {
    expect(comeRighe('a\r\nb\n')).toEqual({ daPrima: 1, daDopo: 1, premessa: '', righe: [' a', ' b'] });
    expect(inRighe(comeRighe('a\nb')).righe.map((r) => r.numero)).toEqual([1, 2]);
  });
});
