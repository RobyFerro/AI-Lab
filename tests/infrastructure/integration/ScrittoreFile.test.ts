import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { LettoreFileDisco } from '../../../src/infrastructure/File/LettoreFileDisco';
import { ScrittoreFileDisco } from '../../../src/infrastructure/File/ScrittoreFileDisco';

const cartelle: string[] = [];
afterEach(() => { for (const c of cartelle.splice(0)) rmSync(c, { recursive: true, force: true }); });
const nuova = () => { const c = mkdtempSync(join(tmpdir(), 'ade-file-')); cartelle.push(c); return c; };

describe('Scrittura dei file sul disco', () => {
  it('Sostituisce il contenuto byte per byte (BOM e CRLF inclusi) senza lasciare file temporanei', async () => {
    const c = nuova();
    const f = join(c, 'a.cs');
    writeFileSync(f, 'vecchio');
    const testo = String.fromCharCode(0xfeff) + 'è nuovo\r\n';
    await new ScrittoreFileDisco().scrivi(f, testo);
    expect(readFileSync(f).equals(Buffer.from(testo, 'utf8'))).toBe(true);
    expect(readdirSync(c)).toEqual(['a.cs']);
  });
  it('Un file in Windows-1252 (è = byte E8) si mostra ma è segnato come non UTF-8; uno UTF-8 con accenti no', async () => {
    const c = nuova();
    const ansi = join(c, 'ansi.txt'), utf = join(c, 'utf.txt');
    writeFileSync(ansi, Buffer.from([0x63, 0x61, 0x66, 0x66, 0xe8, 0x0d, 0x0a]));
    writeFileSync(utf, 'caffè\r\n', 'utf8');
    const l = new LettoreFileDisco();
    expect((await l.leggi(ansi, 1024))?.nonUtf8).toBe(true);
    expect((await l.leggi(utf, 1024))?.nonUtf8).toBe(false);
  });
  it('Se la scrittura fallisce non resta il file temporaneo e l errore arriva a chi chiama', async () => {
    const c = nuova();
    const f = join(c, 'sottocartella-che-non-esiste', 'a.txt');
    await expect(new ScrittoreFileDisco().scrivi(f, 'x')).rejects.toThrow();
    expect(readdirSync(c)).toEqual([]);
  });
  it('La versione letta cambia dopo una scrittura che cambia la dimensione', async () => {
    const c = nuova();
    const f = join(c, 'a.md');
    writeFileSync(f, 'uno');
    const l = new LettoreFileDisco();
    const prima = (await l.leggi(f, 1024))!.versione;
    await new ScrittoreFileDisco().scrivi(f, 'uno e due');
    const dopo = await l.leggi(f, 1024);
    expect(dopo?.testo).toBe('uno e due');
    expect(dopo?.versione).not.toBe(prima);
  });
});
