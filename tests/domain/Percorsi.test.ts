import { describe, expect, it } from 'vitest';
import { eRelativoSicuro, normalizzaMessaggio, righeCambiate } from '../../src/domain/Versioni/Policies/Percorsi';

describe('Percorsi e diff', () => {
  it('Un percorso relativo non esce dalla cartella', () => {
    expect(eRelativoSicuro('src/Carrello.cs')).toBe(true);
    expect(eRelativoSicuro('../altro/x')).toBe(false);
    expect(eRelativoSicuro('C:\\Windows\\x')).toBe(false);
    expect(eRelativoSicuro('/etc/passwd')).toBe(false);
  });
  it('Il messaggio di commit non può essere vuoto', () => {
    expect(normalizzaMessaggio('  ')).toBeUndefined();
    expect(normalizzaMessaggio(' feat: x \r\n')).toBe('feat: x');
  });
  it('Distingue righe aggiunte da righe cambiate', () => {
    const d = ['@@ -1,3 +1,4 @@', ' a', '-b', '+B', '+nuova', ' c'].join('\n');
    expect(righeCambiate(d)).toEqual({ aggiunte: [3], modificate: [2] });
  });
});
