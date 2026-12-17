import { describe, expect, it } from 'vitest';
import { normalizzaModello } from '../../src/domain/Progetti/Policies/Impostazioni';
import { dividiArgomenti } from '../../src/infrastructure/Sessioni/Agenti/ComandoAgente';

describe('Modelli e argomenti', () => {
  it('Accetta i nomi di modello degli agenti, vuoto compreso', () => {
    expect(['', 'opus', 'claude-opus-5-5[1m]', 'gpt-5.1'].map(normalizzaModello)).toEqual(['', 'opus', 'claude-opus-5-5[1m]', 'gpt-5.1']);
    expect(normalizzaModello('opus rm')).toBeUndefined();
  });
  it('Divide gli argomenti rispettando le virgolette', () => {
    expect(dividiArgomenti('--add-dir "C:\\a b" -v')).toEqual(['--add-dir', 'C:\\a b', '-v']);
    expect(dividiArgomenti('  ')).toEqual([]);
  });
});
