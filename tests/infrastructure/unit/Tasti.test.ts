import { describe, expect, it } from 'vitest';
import { combinazione, modificatori, sequenza } from '../../../src/presentation/browser/Tasti';

describe('Tasti per lo strumento computer del browser', () => {
  it('Lettere, cifre e tasti speciali', () => {
    expect(combinazione('a')).toEqual({ key: 'a', code: 'KeyA', windowsVirtualKeyCode: 65, modifiers: 0, text: 'a' });
    expect(combinazione('Enter')).toMatchObject({ key: 'Enter', windowsVirtualKeyCode: 13, text: '\r' });
    expect(combinazione('backspace')).toMatchObject({ key: 'Backspace', windowsVirtualKeyCode: 8 });
    expect(combinazione('F5')).toMatchObject({ key: 'F5', windowsVirtualKeyCode: 116 });
    expect(combinazione('7')).toMatchObject({ code: 'Digit7', text: '7' });
  });
  it('Con Ctrl o Alt non si scrive testo; con Maiusc la lettera è maiuscola', () => {
    const c = combinazione('ctrl+a')!;
    expect(c.modifiers).toBe(2);
    expect(c.text).toBeUndefined();
    expect(combinazione('shift+a')).toMatchObject({ key: 'A', text: 'A', modifiers: 8 });
    expect(combinazione('ctrl+shift+Tab')).toMatchObject({ key: 'Tab', modifiers: 10 });
    expect(combinazione('ctrl++')).toMatchObject({ key: '+', modifiers: 2 });
  });
  it('Sequenze separate da spazi; un tasto sconosciuto è un errore', () => {
    expect((sequenza('Tab Tab Enter') as { tasti: unknown[] }).tasti).toHaveLength(3);
    expect(sequenza('ctrl+a TastoStrano')).toEqual({ errore: 'TastoStrano' });
    expect(sequenza('iper+a')).toEqual({ errore: 'iper+a' });
  });
  it('Modificatori dei clic', () => {
    expect(modificatori('ctrl+shift')).toBe(10);
    expect(modificatori(undefined)).toBe(0);
  });
});
