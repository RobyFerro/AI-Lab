import { describe, expect, it } from 'vitest';
import { prossimoStato, statoAllaRiapertura } from '../../src/domain/Sessioni/Policies/CicloStato';

describe('Ciclo di stato di una sessione', () => {
  it('Una sessione fermata dall utente non risulta in errore', () => {
    expect(prossimoStato('turno-concluso', { tipo: 'uscita', codice: 1, interrotta: true }, true)).toBe('da-riprendere');
    expect(prossimoStato('turno-concluso', { tipo: 'uscita', codice: 1 }, true)).toBe('errore');
  });
  it('Un agente che riporta lo stato parte in attesa di un prompt', () => {
    expect(prossimoStato('mai-avviata', { tipo: 'avviata', riportaStato: true }, false)).toBe('turno-concluso');
  });
  it('Un agente che non riporta lo stato risulta soltanto aperto', () => {
    expect(prossimoStato('mai-avviata', { tipo: 'avviata', riportaStato: false }, false)).toBe('attiva');
    expect(prossimoStato('attiva', { tipo: 'prompt' }, false)).toBe('attiva');
  });
  it('Un permesso chiesto a metà lavoro ferma l agente: ti aspetta', () => {
    expect(prossimoStato('al-lavoro', { tipo: 'attesa' }, true)).toBe('ti-aspetta');
  });
  it('La notifica di inattività dopo un turno concluso non cambia lo stato', () => {
    expect(prossimoStato('turno-concluso', { tipo: 'attesa' }, true)).toBe('turno-concluso');
  });
  it('Concesso il permesso, lo strumento che parte riporta al lavoro', () => {
    expect(prossimoStato('ti-aspetta', { tipo: 'strumento' }, true)).toBe('al-lavoro');
  });
  it('Un uscita con codice diverso da zero è un errore', () => {
    expect(prossimoStato('al-lavoro', { tipo: 'uscita', codice: 2 }, true)).toBe('errore');
  });
  it('Un uscita pulita lascia la conversazione da riprendere, se si può', () => {
    expect(prossimoStato('turno-concluso', { tipo: 'uscita', codice: 0 }, true)).toBe('da-riprendere');
    expect(prossimoStato('attiva', { tipo: 'uscita', codice: 0 }, false)).toBe('chiusa');
  });
  it('Un hook che arriva tardi non fa risorgere una sessione chiusa', () => {
    expect(prossimoStato('da-riprendere', { tipo: 'prompt' }, true)).toBe('da-riprendere');
    expect(prossimoStato('errore', { tipo: 'fine-turno' }, true)).toBe('errore');
  });
  it('Alla riapertura di AI Lab ciò che era vivo si riprende o è chiuso', () => {
    expect(statoAllaRiapertura('al-lavoro', true)).toBe('da-riprendere');
    expect(statoAllaRiapertura('attiva', false)).toBe('chiusa');
    expect(statoAllaRiapertura('errore', true)).toBe('errore');
  });
});
