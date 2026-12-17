import { describe, expect, it } from 'vitest';
import { Sessione } from '../../src/domain/Sessioni/Aggregates/Sessione';

const nuova = (agente: 'claude' | 'codex' | 'shell') =>
  Sessione.nuova({ id: 's1', idProgetto: 'p1', nome: 'prova', agente, cartella: 'C:\\x', idConversazione: 'c1', modello: '', argomenti: '', creataIl: '2026-12-15T10:00:00Z' });

describe('Sessione', () => {
  it('Una sessione Claude Code mai avviata non si riprende; dopo l avvio sì', () => {
    const s = nuova('claude');
    expect(s.riprendibile).toBe(false);
    s.segnaAvviata(true, 'T1');
    expect(s.riprendibile).toBe(true);
    expect(s.stato).toBe('turno-concluso');
  });
  it('Una shell non si riprende mai', () => {
    const s = nuova('shell');
    s.segnaAvviata(false, 'T1');
    expect(s.riprendibile).toBe(false);
    expect(s.applica({ tipo: 'uscita', codice: 0 }, 'T2')).toBe(true);
    expect(s.stato).toBe('chiusa');
  });
  it('applica dice se lo stato è cambiato', () => {
    const s = nuova('claude');
    s.segnaAvviata(true, 'T1');
    expect(s.applica({ tipo: 'fine-turno' }, 'T2')).toBe(false);
    expect(s.applica({ tipo: 'prompt' }, 'T2')).toBe(true);
  });
});
