import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { afterAll, describe, expect, it } from 'vitest';
import { LettoreGitCli } from '../../../src/infrastructure/Versioni/LettoreGitCli';
import { ScrittoreGitCli } from '../../../src/infrastructure/Versioni/ScrittoreGitCli';

const r = mkdtempSync(join(tmpdir(), 'ade-cache-'));
const g = (...a: string[]) => execFileSync('git', ['-c', 'user.name=Prova', '-c', 'user.email=prova@example.invalid', ...a], { cwd: r });
g('init', '-q', '-b', 'main'); writeFileSync(join(r, 'a.txt'), 'uno\n'); g('add', '.'); g('commit', '-q', '-m', 'primo');
afterAll(() => rmSync(r, { recursive: true, force: true }));
const attendi = async (cond: () => Promise<boolean>) => { for (let i = 0; i < 40; i++) { if (await cond()) return true; await new Promise((ok) => setTimeout(ok, 50)); } return false; };

// git e gli eventi del disco, con il resto della suite in parallelo: più dei 5 s predefiniti.
describe('Cache delle letture git', { timeout: 30_000 }, () => {
  const l = new LettoreGitCli();
  it('I file ignorati da git e quelli di un worktree annidato non buttano le letture della cartella principale', async () => {
    writeFileSync(join(r, '.gitignore'), 'bin/\n.annidati/\n'); g('add', '.gitignore'); g('commit', '-q', '-m', 'ignora');
    const wt = join(r, '.annidati', 'w1');
    g('worktree', 'add', '-q', '-b', 'w1', wt);
    expect(await l.modifiche(r)).toEqual([]);
    await l.modifiche(wt);
    const prima = await l.cronologia(r, 5);
    execFileSync('cmd', ['/c', 'mkdir', join(r, 'bin')]); writeFileSync(join(r, 'bin', 'x.dll'), 'x');
    writeFileSync(join(wt, 'nuovo.txt'), 'n');
    expect(await attendi(async () => (await l.modifiche(wt)).length === 1)).toBe(true);
    // La cartella principale: stesso risultato, preso dalla cache (stesso oggetto).
    expect(await l.cronologia(r, 5)).toEqual(prima);
    expect(await l.modifiche(r)).toEqual([]);
    g('worktree', 'remove', '--force', wt);
  });
  it('Un file cambiato fuori da ADE invalida la lettura ricordata', async () => {
    expect(await l.modifiche(r)).toEqual([]);
    expect(await l.modifiche(r)).toEqual([]);
    writeFileSync(join(r, 'a.txt'), 'due\n');
    expect(await attendi(async () => (await l.modifiche(r)).length === 1)).toBe(true);
  });
  it('Un commit fatto fuori da ADE (terminale, agente) si vede nella cronologia', async () => {
    const n = (await l.cronologia(r, 10)).length;
    g('commit', '-q', '-am', 'secondo');
    expect(await attendi(async () => (await l.cronologia(r, 10)).length === n + 1)).toBe(true);
  });
  it('Un commit fatto da ADE si vede subito, senza aspettare il disco', async () => {
    writeFileSync(join(r, 'b.txt'), 'b\n');
    expect(await attendi(async () => (await l.modifiche(r)).length === 1)).toBe(true);
    const c = await new ScrittoreGitCli().commit(r, ['b.txt'], 'terzo', false);
    expect(c.ok).toBe(true);
    expect((await l.cronologia(r, 10)).map((x) => x.titolo)[0]).toBe('terzo');
    expect(await l.modifiche(r)).toEqual([]);
  });
});
