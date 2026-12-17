import { describe, expect, it } from 'vitest';
import { leggiWorktreePorcelain } from '../../../src/infrastructure/Versioni/LettoreGitCli';
import { copiaDellaCartella } from '../../../src/domain/Progetti/Policies/CopiaDellaCartella';

describe('Copie di lavoro', () => {
  it('Legge l elenco dei worktree: il primo è il principale', () => {
    const t = 'worktree C:/repos/negozio\nHEAD abc\nbranch refs/heads/main\n\nworktree C:/repos/negozio.worktrees/carrello\nHEAD def\nbranch refs/heads/ade/carrello\n\nworktree C:/tmp/x\nHEAD 123\ndetached\n';
    const c = leggiWorktreePorcelain(t);
    expect(c.map((x) => [x.ramo, x.principale])).toEqual([['main', true], ['ade/carrello', false], ['(nessun ramo)', false]]);
  });
  it('Una sessione in una sottocartella appartiene alla copia più specifica', () => {
    const copie = ['C:\\repos\\negozio', 'C:\\repos\\negozio\\.claude\\worktrees\\prova'];
    expect(copiaDellaCartella('c:\\REPOS\\negozio\\api', copie)).toBe(copie[0]);
    expect(copiaDellaCartella('C:\\repos\\negozio\\.claude\\worktrees\\prova\\web', copie)).toBe(copie[1]);
    expect(copiaDellaCartella('C:\\repos\\negozio-vecchio', copie)).toBeUndefined();
  });
});
