import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { nomiDoppi, pesoAvvio } from '../../../src/domain/Harness/Policies/Peso';
import { leggiFrontmatter } from '../../../src/infrastructure/Harness/Frontmatter';
import { LettoreHarnessDisco } from '../../../src/infrastructure/Harness/LettoreHarnessDisco';

const radice = mkdtempSync(join(tmpdir(), 'ade-harness-'));
afterAll(() => rmSync(radice, { recursive: true, force: true }));
const scrivi = (p: string, t: string) => { mkdirSync(dirname(join(radice, p)), { recursive: true }); writeFileSync(join(radice, p), t); };

describe('Harness di Claude Code', () => {
  scrivi('casa/.claude/CLAUDE.md', 'personale');
  scrivi('casa/.claude/skills/revisione-pr/SKILL.md', '---\nname: revisione-pr\ndescription: Rilegge una PR.\n---\ncorpo');
  scrivi('casa/.claude/settings.json', JSON.stringify({ env: { SEGRETO: 'x' }, permissions: { allow: ['Bash(git status)'] } }));
  scrivi('repo/CLAUDE.md', 'istruzioni del progetto, quaranta caratteri');
  scrivi('repo/.claude/skills/revisione-pr/SKILL.md', '---\nname: revisione-pr\ndescription: >\n  Rilegge una pull request\n  con le regole del repo.\n---\n');
  scrivi('repo/.claude/agents/esploratore.md', '---\nname: esploratore\ndescription: "Cerca nel codice"\n---\n');
  scrivi('repo/.claude/settings.json', '{ rovinato');
  scrivi('repo/.mcp.json', JSON.stringify({ mcpServers: { docs: { command: 'C:/bin/docs-mcp.exe', args: ['--token', 'parola-riservata'] } } }));

  it('Legge istruzioni, skill, agenti, permessi e MCP; non espone «env» né gli argomenti dei server', async () => {
    const l = await new LettoreHarnessDisco(join(radice, 'casa')).leggi('claude', join(radice, 'repo'));
    const per = (c: string) => l.voci.filter((v) => v.categoria === c).map((v) => `${v.ambito}:${v.nome}`).sort();
    expect(per('istruzioni').filter((x) => !x.startsWith('superiore'))).toEqual(['personale:CLAUDE.md', 'progetto:CLAUDE.md']);
    expect(per('skill')).toEqual(['personale:revisione-pr', 'progetto:revisione-pr']);
    expect(per('agenti')).toEqual(['progetto:esploratore']);
    expect(per('permessi')).toEqual(['personale:Bash(git status)']);
    expect(l.voci.find((v) => v.categoria === 'mcp' && v.ambito === 'progetto')?.descrizione).toBe('stdio · docs-mcp.exe');
    expect(JSON.stringify(l)).not.toContain('parola-riservata');
    expect(JSON.stringify(l)).not.toContain('SEGRETO');
    expect(l.illeggibili.map((i) => i.percorso)).toEqual([join(radice, 'repo', '.claude', 'settings.json')]);
    expect(nomiDoppi(l.voci).map((v) => v.ambito).sort()).toEqual(['personale', 'progetto']);
    expect(pesoAvvio(l.voci).perCategoria.istruzioni).toBeGreaterThan(0);
  });

  it('Il frontmatter accetta virgolette e blocchi ripiegati', () => {
    expect(leggiFrontmatter('---\nname: a\ndescription: >\n  uno\n  due\n---\nx').description).toBe('uno due');
    expect(leggiFrontmatter("---\ndescription: 'tra apici'\n---\n").description).toBe('tra apici');
  });
});
