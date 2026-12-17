import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { chiedeFiducia } from '../../../src/infrastructure/Sessioni/Agenti/FiduciaClaude';

const c = mkdtempSync(join(tmpdir(), 'ade-fiducia-'));
afterEach(() => undefined);
process.on('exit', () => rmSync(c, { recursive: true, force: true }));

describe('Fiducia nella cartella (Claude Code)', () => {
  const f = join(c, 'claude.json');
  writeFileSync(f, JSON.stringify({ projects: { 'C:/repos/negozio': { hasTrustDialogAccepted: true }, 'C:/repos/altro': { hasTrustDialogAccepted: false } } }));
  it('Una cartella fidata, o dentro una fidata, non chiede', () => {
    expect(chiedeFiducia('C:\\repos\\negozio', f)).toBe(false);
    expect(chiedeFiducia('c:\\REPOS\\negozio\\api', f)).toBe(false);
  });
  it('Le altre chiedono, e senza file si assume che chieda', () => {
    expect(chiedeFiducia('C:\\repos\\altro', f)).toBe(true);
    expect(chiedeFiducia('C:\\repos\\negozio-2', f)).toBe(true);
    expect(chiedeFiducia('C:\\repos\\negozio', join(c, 'manca.json'))).toBe(true);
  });
});
