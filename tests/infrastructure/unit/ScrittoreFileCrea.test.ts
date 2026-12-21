import { mkdtempSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ScrittoreFileDisco } from '../../../src/infrastructure/File/ScrittoreFileDisco';

describe('Creazione ed eliminazione di file', () => {
  it('Crea le cartelle che mancano, non tocca un file che esiste già, elimina anche ciò che non c è', async () => {
    const casa = mkdtempSync(join(tmpdir(), 'ailab-crea-'));
    try {
      const s = new ScrittoreFileDisco(), f = join(casa, '.ailab', 'note', 'a.md');
      expect(await s.crea(f, 'primo')).toBe(true);
      expect(await s.crea(f, 'secondo')).toBe(false);
      expect(readFileSync(f, 'utf8')).toBe('primo');
      await s.elimina(f);
      expect(existsSync(f)).toBe(false);
      await expect(s.elimina(f)).resolves.toBeUndefined();
    } finally { rmSync(casa, { recursive: true, force: true }); }
  });
});
