import { describe, expect, it } from 'vitest';
import type { ChatMargineDto, DomandaMargineDto } from '../../src/presentation/contracts/api';
import { anteprima, applica, conta, nellOrdine, ordinate, statoDi } from '../../src/renderer/margineChat';

const domanda = (altro: Partial<DomandaMargineDto> = {}): DomandaMargineDto => ({ id: 'd', domanda: 'Perché?', risposta: 'Così.', stato: 'fatto', esito: '', motivo: '', sintetica: false, ...altro });
const chat = (id: string, altro: Partial<ChatMargineDto> = {}): ChatMargineDto => ({ id, titolo: id, creataIl: '2026-12-24T10:00:00Z', aggiornataIl: '2026-12-24T10:00:00Z', daLeggere: false, domande: [domanda()], ...altro });
const risponde = (r: string) => chat('c', { domande: [domanda({ risposta: r })] });

describe('Chat a margine nel pannello', () => {
  it('Un cambiamento sostituisce la chat, ne aggiunge una nuova o la toglie', () => {
    const e = [chat('a'), chat('b')];
    expect(applica(e, 'b', chat('b', { titolo: 'nuovo' })).map((c) => c.titolo)).toEqual(['a', 'nuovo']);
    expect(applica(e, 'c', chat('c')).map((c) => c.id)).toEqual(['a', 'b', 'c']);
    expect(applica(e, 'a', null).map((c) => c.id)).toEqual(['b']);
  });

  it('In cima quella usata per ultima', () => {
    const e = [chat('vecchia'), chat('nuova', { aggiornataIl: '2026-12-24T12:00:00Z' }), chat('media', { aggiornataIl: '2026-12-24T11:00:00Z' })];
    expect(ordinate(e).map((c) => c.id)).toEqual(['nuova', 'media', 'vecchia']);
  });

  it('Mentre si usa l’elenco le righe non si spostano: cambia il contenuto, le nuove vanno in cima', () => {
    const e = [chat('a', { aggiornataIl: '2026-12-24T12:00:00Z', titolo: 'A2' }), chat('b'), chat('nuova', { aggiornataIl: '2026-12-24T13:00:00Z' })];
    expect(nellOrdine(e, ['b', 'tolta', 'a']).map((c) => c.titolo)).toEqual(['nuova', 'b', 'A2']);
  });

  it('Una risposta che non viene dal modello vale come non riuscita, e non fa da anteprima', () => {
    const c = chat('c', { domande: [domanda({ risposta: 'Vera' }), domanda({ sintetica: true, risposta: '(No answer available)' })] });
    expect(statoDi(c)).toBe('errore');
    expect(anteprima(c)).toBe('Vera');
  });

  it('Lo stato: prima ciò che è in corso, poi l’ultima domanda fallita, poi la risposta da leggere', () => {
    const fila = domanda({ stato: 'in-fila' }), ora = domanda({ stato: 'attesa' }), male = domanda({ stato: 'errore', esito: 'tempo' });
    expect(statoDi(chat('c', { domande: [ora, fila], daLeggere: true }))).toBe('risponde');
    expect(statoDi(chat('c', { domande: [domanda(), fila] }))).toBe('in-fila');
    expect(statoDi(chat('c', { domande: [domanda(), male], daLeggere: true }))).toBe('errore');
    // Una domanda fallita e poi superata da un'altra riuscita non conta più.
    expect(statoDi(chat('c', { domande: [male, domanda()], daLeggere: true }))).toBe('da-leggere');
    expect(statoDi(chat('c'))).toBe('');
  });

  it('L’anteprima è la prima riga dell’ultima risposta, senza i segni del Markdown', () => {
    expect(anteprima(risponde('\n## **Sì**, con `pay()`\n\nPoi il resto'))).toBe('Sì, con pay()');
    expect(anteprima(risponde('- Vedi [la guida](https://x.it/a_b)'))).toBe('Vedi la guida');
    expect(anteprima(risponde('```ts\nconst snake_case = 1;\n```'))).toBe('const snake_case = 1;');
    expect(anteprima(risponde('1. Primo passo'))).toBe('Primo passo');
    expect(anteprima(chat('c', { domande: [domanda({ risposta: 'Prima' }), domanda({ risposta: 'Seconda' }), domanda({ stato: 'in-fila', risposta: '' })] }))).toBe('Seconda');
    expect(anteprima(chat('c', { domande: [domanda({ stato: 'attesa', risposta: '' })] }))).toBe('');
  });

  it('Il conto sul tasto del pannello non comprende la chat che si sta guardando', () => {
    const e = [chat('a', { daLeggere: true }), chat('b', { daLeggere: true }), chat('c', { domande: [domanda({ stato: 'attesa' })] })];
    expect(conta(e, null)).toEqual({ daLeggere: 2, inCorso: 1 });
    expect(conta(e, 'a')).toEqual({ daLeggere: 1, inCorso: 1 });
  });
});
