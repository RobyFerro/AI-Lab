import { describe, expect, it } from 'vitest';
import { righeVoce, senzaCampo } from '../../src/renderer/righeAnteprima';

describe('righe dell’anteprima', () => {
  it('toglie il campo di Claude Code e i suoi suggerimenti', () => {
    expect(senzaCampo(['● Fatto.', '──────', '❯', '──────', '  ? for shortcuts'])).toEqual(['● Fatto.']);
  });
  it('lascia intere le richieste e le uscite di una shell', () => {
    expect(senzaCampo(['Procedo?', '❯ 1. Sì', '  2. No'])).toEqual(['Procedo?', '❯ 1. Sì', '  2. No']);
    expect(senzaCampo(['PS C:\\lavoro>', 'fatto', '>'])).toEqual(['PS C:\\lavoro>', 'fatto', '>']);
  });
  it('riduce le voci della chat a righe di testo', () => {
    expect(righeVoce({ tipo: 'assistente', id: '1', testo: 'Uno\n\nDue  ', inCorso: false })).toEqual(['Uno', 'Due']);
    expect(righeVoce({ tipo: 'utente', id: '2', testo: 'ciao' })).toEqual(['> ciao']);
    expect(righeVoce({ tipo: 'domanda', id: '3', idStrumento: 's', domande: [{ domanda: 'Quale?', titolo: '', multipla: false, opzioni: [] }], stato: 'in-attesa', risposte: {} })).toEqual(['? Quale?']);
  });
});
