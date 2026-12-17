import { describe, expect, it } from 'vitest';
import { attribuzioneDi, eComandoCommit, hashDaUscitaCommit } from '../../src/domain/Versioni/Policies/Attribuzione';

describe('Attribuzione dei commit', () => {
  it('Legge l hash dall uscita di git commit, anche al primo commit e con rami a più livelli', () => {
    expect(hashDaUscitaCommit('[main 1a2b3c4] Aggiunge il carrello\n 1 file changed')).toEqual(['1a2b3c4']);
    expect(hashDaUscitaCommit('[feature/sconti (root-commit) abcdef0] Primo')).toEqual(['abcdef0']);
    expect(hashDaUscitaCommit('nothing to commit, working tree clean')).toEqual([]);
  });
  it('Riconosce git commit nei comandi, non i comandi che lo nominano soltanto', () => {
    expect(eComandoCommit('git add . && git commit -m "x"')).toBe(true);
    expect(eComandoCommit('git -C ../repo commit -m x')).toBe(true);
    expect(eComandoCommit('git log --oneline')).toBe(false);
    expect(eComandoCommit('echo commit')).toBe(false);
  });
  it('Un hash abbreviato attribuisce il commit intero; vince il pannello di AI Lab', () => {
    const a = [{ hash: '1a2b3c4', idSessione: 's1', origine: 'registro' as const, quando: '' }, { hash: '1a2b3c4d', idSessione: 's2', origine: 'ade' as const, quando: '' }];
    expect(attribuzioneDi('1a2b3c4d5e6f', a)?.idSessione).toBe('s2');
    expect(attribuzioneDi('1a2b3c4fff', a)?.idSessione).toBe('s1');
    expect(attribuzioneDi('ffff', a)).toBeUndefined();
  });
});
