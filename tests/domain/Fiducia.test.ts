import { describe, expect, it } from 'vitest';
import { prossimoStato } from '../../src/domain/Sessioni/Policies/CicloStato';

describe('Avvio con una domanda in sospeso', () => {
  it('Un agente che parte chiedendo fiducia ti aspetta; quando è pronto il turno è concluso', () => {
    const s = prossimoStato('mai-avviata', { tipo: 'avviata', riportaStato: true, inAttesa: 'fiducia' }, false);
    expect(s).toBe('ti-aspetta');
    expect(prossimoStato(s, { tipo: 'pronta' }, true)).toBe('turno-concluso');
  });
  it('«Pronta» non sveglia una sessione al lavoro né una chiusa', () => {
    expect(prossimoStato('al-lavoro', { tipo: 'pronta' }, true)).toBe('al-lavoro');
    expect(prossimoStato('chiusa', { tipo: 'pronta' }, true)).toBe('chiusa');
  });
});
