import { describe, expect, it } from 'vitest';
import { MAX_BYTE_IMMAGINE_CHAT, MAX_IMMAGINI_CHAT } from '../../src/presentation/contracts/api';
import { cambio, immagini } from '../../src/presentation/trasporto/IngressiChat';

describe('Ciò che la finestra manda alla chat', () => {
  it('Le immagini passano solo se sono di un tipo ammesso e in base64', () => {
    const buona = { tipo: 'image/png', dati: 'QUJD' };
    expect(immagini([buona, { tipo: 'image/jpeg', dati: 'QUI=' }])).toEqual([buona, { tipo: 'image/jpeg', dati: 'QUI=' }]);
    expect(immagini([
      { tipo: 'image/svg+xml', dati: 'QUJD' },
      { tipo: 'image/png', dati: '' },
      { tipo: 'image/png', dati: 'non è base64' },
      { tipo: 'image/png', dati: 'data:image/png;base64,QUJD' },
      { tipo: 'image/png' },
      null,
      'testo',
    ])).toEqual([]);
    expect(immagini('QUJD')).toEqual([]);
    expect(immagini(undefined)).toEqual([]);
  });
  it('Non più immagini di quante ne porta un messaggio, e nessuna oltre il peso ammesso', () => {
    const tante = Array.from({ length: MAX_IMMAGINI_CHAT + 5 }, () => ({ tipo: 'image/png', dati: 'QUJD' }));
    expect(immagini(tante)).toHaveLength(MAX_IMMAGINI_CHAT);
    const limite = Math.ceil(MAX_BYTE_IMMAGINE_CHAT / 3) * 4;
    expect(immagini([{ tipo: 'image/png', dati: 'A'.repeat(limite) }])).toHaveLength(1);
    expect(immagini([{ tipo: 'image/png', dati: 'A'.repeat(limite + 4) }])).toEqual([]);
  });
  it('Un cambio dice che cosa cambiare e porta un valore breve, senza altro', () => {
    expect(cambio({ tipo: 'modalita', valore: 'acceptEdits', altro: 1 })).toEqual({ tipo: 'modalita', valore: 'acceptEdits' });
    expect(cambio({ tipo: 'modello', valore: 'claude-fable-5-2[1m]' })).toEqual({ tipo: 'modello', valore: 'claude-fable-5-2[1m]' });
    expect(cambio({ tipo: 'effort', valore: '' })).toEqual({ tipo: 'effort', valore: '' });
    expect(cambio({ tipo: 'cartella', valore: 'x' })).toBeUndefined();
    expect(cambio({ tipo: 'modello', valore: 'sonnet --dangerously-skip-permissions' })).toBeUndefined();
    expect(cambio({ tipo: 'modello', valore: 'x'.repeat(81) })).toBeUndefined();
    expect(cambio({ tipo: 'modello', valore: 7 })).toBeUndefined();
    expect(cambio(null)).toBeUndefined();
  });
});
