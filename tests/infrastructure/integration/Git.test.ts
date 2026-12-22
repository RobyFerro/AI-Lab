import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { LettoreGitCli } from '../../../src/infrastructure/Versioni/LettoreGitCli';
import { ScrittoreGitCli } from '../../../src/infrastructure/Versioni/ScrittoreGitCli';

const r = mkdtempSync(join(tmpdir(), 'ade-git-'));
afterAll(() => rmSync(r, { recursive: true, force: true }));
const g = (...a: string[]) => execFileSync('git', a, { cwd: r }).toString();

describe('Git su un repository vero (sintetico)', { timeout: 30_000 }, () => {
  g('init', '-q', '-b', 'main'); g('config', 'user.email', 'prova@esempio.it'); g('config', 'user.name', 'Prova');
  writeFileSync(join(r, 'a.txt'), 'uno\n'); g('add', '.'); g('commit', '-qm', 'primo');
  it('Vede modifiche e file nuovi; il commit prende solo i file scelti', async () => {
    writeFileSync(join(r, 'a.txt'), 'uno\ndue\n');
    writeFileSync(join(r, 'b.txt'), 'nuovo\n');
    const l = new LettoreGitCli();
    const m = await l.modifiche(r);
    expect(m.map((x) => [x.percorso, x.stato, x.aggiunte]).sort()).toEqual([['a.txt', 'M', 1], ['b.txt', 'U', null]]);
    expect(await l.diff(r, 'b.txt')).toContain('+nuovo');
    const c = await new ScrittoreGitCli().commit(r, ['a.txt'], 'secondo', false);
    expect(c.ok).toBe(true);
    expect((await l.modifiche(r)).map((x) => x.percorso)).toEqual(['b.txt']);
    const log = await l.cronologia(r, 10);
    expect(log.map((x) => x.titolo)).toEqual(['secondo', 'primo']);
    expect(log[0]!.riferimenti).toContain('main');
    expect((await l.fileDelCommit(r, log[0]!.hash)).map((x) => x.percorso)).toEqual(['a.txt']);
  });
  it('Il ripristino riporta i file versionati all ultimo commit e cancella i nuovi scelti', async () => {
    writeFileSync(join(r, 'a.txt'), 'cambiato\n');
    writeFileSync(join(r, 'c.txt'), 'nuovo\n');
    const s = new ScrittoreGitCli();
    expect((await s.ripristina(r, ['a.txt', 'c.txt'])).ok).toBe(true);
    const m = await new LettoreGitCli().modifiche(r);
    expect(m.map((x) => x.percorso)).toEqual(['b.txt']);
  });
  it('Il ripristino rimette un file tolto con git rm e toglie uno aggiunto con git add', async () => {
    execFileSync('git', ['rm', '-q', 'a.txt'], { cwd: r });
    writeFileSync(join(r, 'd.txt'), 'aggiunto\n');
    execFileSync('git', ['add', 'd.txt'], { cwd: r });
    expect((await new ScrittoreGitCli().ripristina(r, ['a.txt', 'd.txt'])).ok).toBe(true);
    const m = await new LettoreGitCli().modifiche(r);
    expect(m.map((x) => x.percorso)).toEqual(['b.txt']);
    expect(existsSync(join(r, 'd.txt'))).toBe(false);
    expect(existsSync(join(r, 'a.txt'))).toBe(true);
  });
  it('Un worktree con modifiche si rimuove solo forzando; il suo ramo si elimina a parte', async () => {
    const s = new ScrittoreGitCli();
    const wt = r + '-wt';
    expect((await s.aggiungiWorktree(r, wt, 'ade/prova', undefined)).ok).toBe(true);
    expect(await new LettoreGitCli().rami(r)).toContain('ade/prova');
    writeFileSync(join(wt, 'x.txt'), 'perso\n');
    expect((await s.rimuoviWorktree(r, wt, false)).ok).toBe(false);
    expect((await s.rimuoviWorktree(r, wt, true)).ok).toBe(true);
    expect((await s.eliminaRamo(r, 'ade/prova')).ok).toBe(true);
    expect(await new LettoreGitCli().rami(r)).not.toContain('ade/prova');
  });
  it('Il push imposta il remoto la prima volta; senza remoto fallisce con un errore', async () => {
    const s = new ScrittoreGitCli();
    expect((await s.push(r)).ok).toBe(false);
    const nudo = mkdtempSync(join(tmpdir(), 'ade-nudo-'));
    try {
      execFileSync('git', ['init', '-q', '--bare', nudo]);
      g('remote', 'add', 'origin', nudo);
      expect((await s.push(r)).ok).toBe(true);
      const l = new LettoreGitCli();
      expect((await l.cronologia(r, 5))[0]!.nonInviato).toBe(false);
    } finally { rmSync(nudo, { recursive: true, force: true }); }
  });
});

describe('Partire dal remoto (sintetico, senza rete)', { timeout: 30_000 }, () => {
  const base = mkdtempSync(join(tmpdir(), 'ade-remoto-'));
  afterAll(() => rmSync(base, { recursive: true, force: true }));
  const x = (cwd: string, ...a: string[]) => execFileSync('git', a, { cwd }).toString();
  it('Scarica il ramo aggiornato, il worktree parte da lì e non segue il ramo remoto', async () => {
    const origine = join(base, 'origine');
    x(base, 'init', '-q', '-b', 'main', origine);
    x(origine, 'config', 'user.email', 'prova@esempio.it'); x(origine, 'config', 'user.name', 'Prova');
    writeFileSync(join(origine, 'a.txt'), 'uno\n'); x(origine, 'add', '.'); x(origine, 'commit', '-qm', 'primo');
    const copia = join(base, 'copia');
    x(base, 'clone', '-q', origine, copia);
    writeFileSync(join(origine, 'a.txt'), 'due\n'); x(origine, 'commit', '-qam', 'secondo sul remoto');
    const l = new LettoreGitCli();
    const s = new ScrittoreGitCli();
    expect(await l.ramiRemoti(copia)).toEqual(['main']);
    expect((await s.aggiornaDalRemoto(copia, 'main')).ok).toBe(true);
    const wt = join(base, 'copia.worktrees', 'nuovo');
    expect((await s.aggiungiWorktree(copia, wt, 'ade/nuovo', 'origin/main')).ok).toBe(true);
    expect(x(wt, 'log', '-1', '--format=%s').trim()).toBe('secondo sul remoto');
    expect(() => x(wt, 'rev-parse', '--abbrev-ref', '@{u}')).toThrow();
    expect((await s.aggiornaDalRemoto(copia, 'non-esiste')).ok).toBe(false);
  });
  it('Pull solo in avanti veloce: arriva il commit del remoto; un ramo senza remoto o divergente non si tocca', async () => {
    const origine = join(base, 'o2');
    x(base, 'init', '-q', '-b', 'main', origine);
    x(origine, 'config', 'user.email', 'prova@esempio.it'); x(origine, 'config', 'user.name', 'Prova');
    writeFileSync(join(origine, 'a.txt'), 'uno\n'); x(origine, 'add', '.'); x(origine, 'commit', '-qm', 'primo');
    const copia = join(base, 'c2');
    x(base, 'clone', '-q', origine, copia);
    x(copia, 'config', 'user.email', 'prova@esempio.it'); x(copia, 'config', 'user.name', 'Prova');
    writeFileSync(join(origine, 'a.txt'), 'due\n'); x(origine, 'commit', '-qam', 'dal remoto');
    const s = new ScrittoreGitCli();
    expect((await s.pull(copia)).ok).toBe(true);
    expect(x(copia, 'log', '-1', '--format=%s').trim()).toBe('dal remoto');
    writeFileSync(join(origine, 'b.txt'), 'r\n'); x(origine, 'add', '.'); x(origine, 'commit', '-qm', 'ancora remoto');
    writeFileSync(join(copia, 'c.txt'), 'l\n'); x(copia, 'add', '.'); x(copia, 'commit', '-qm', 'locale');
    expect((await s.pull(copia)).ok).toBe(false);
    expect(x(copia, 'log', '-1', '--format=%s').trim()).toBe('locale');
    x(copia, 'checkout', '-q', '-b', 'solo-locale');
    const r = await s.pull(copia);
    expect(!r.ok && r.error.description).toContain('non segue');
  });
  it('Fetch sposta solo i rami del remoto; il cambio di ramo segue il remoto, e rifiuta i rami occupati e le modifiche in conflitto', async () => {
    const origine = join(base, 'o3');
    x(base, 'init', '-q', '-b', 'main', origine);
    x(origine, 'config', 'user.email', 'prova@esempio.it'); x(origine, 'config', 'user.name', 'Prova');
    writeFileSync(join(origine, 'a.txt'), 'uno\n'); x(origine, 'add', '.'); x(origine, 'commit', '-qm', 'primo');
    const copia = join(base, 'c3');
    x(base, 'clone', '-q', origine, copia);
    x(origine, 'switch', '-q', '-c', 'sviluppo'); writeFileSync(join(origine, 'a.txt'), 'sviluppo\n'); x(origine, 'commit', '-qam', 'su sviluppo');
    x(origine, 'switch', '-q', 'main'); writeFileSync(join(origine, 'b.txt'), 'b\n'); x(origine, 'add', '.'); x(origine, 'commit', '-qm', 'secondo');
    const l = new LettoreGitCli();
    const s = new ScrittoreGitCli();
    const prima = x(copia, 'rev-parse', 'HEAD');
    expect(await l.ramiRemoti(copia)).toEqual(['main']);
    expect((await s.scarica(copia)).ok).toBe(true);
    expect(await l.ramiRemoti(copia)).toEqual(['main', 'sviluppo']);
    expect(x(copia, 'rev-parse', 'HEAD')).toBe(prima);
    expect((await l.statoRamo(copia))?.indietro).toBe(1);

    // Una modifica che il cambio sovrascriverebbe: Git rifiuta e il file resta com'è.
    writeFileSync(join(copia, 'a.txt'), 'in sospeso\n');
    expect((await s.cambiaRamo(copia, 'sviluppo', true)).ok).toBe(false);
    expect(readFileSync(join(copia, 'a.txt'), 'utf8')).toBe('in sospeso\n');
    expect(await l.rami(copia)).toEqual(['main']);
    x(copia, 'restore', 'a.txt');

    expect((await s.cambiaRamo(copia, 'sviluppo', true)).ok).toBe(true);
    expect(await l.statoRamo(copia)).toMatchObject({ ramo: 'sviluppo', haRemoto: true });
    expect((await s.cambiaRamo(copia, 'main', false)).ok).toBe(true);
    expect((await s.aggiungiWorktree(copia, join(base, 'c3-wt'), 'sviluppo', undefined)).ok).toBe(true);
    expect((await s.cambiaRamo(copia, 'sviluppo', false)).ok).toBe(false);
    expect((await l.statoRamo(copia))?.ramo).toBe('main');
  });
  it('Fetch senza remoto lo dice', async () => {
    const solo = join(base, 'solo');
    x(base, 'init', '-q', '-b', 'main', solo);
    const r = await new ScrittoreGitCli().scarica(solo);
    expect(!r.ok && r.error.description).toContain('non ha un remoto');
  });
});
