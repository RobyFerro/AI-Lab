import { describe, expect, it } from 'vitest';
import { percorsoScelto, preferenzeDa, validaPreferenza, TEMI_TERMINALE } from '../../src/domain/Preferenze/Policies/Preferenze';

describe('Preferenze', () => {
  it('Senza niente di salvato valgono i predefiniti', () => {
    expect(preferenzeDa({})).toEqual({ percorsi: { claude: '', codex: '', shell: '' }, notifiche: true, lingua: 'sistema', interfacciaClaude: 'chat', terminale: { carattere: '', dimensione: 13, peso: 'normale', interlinea: 1, spaziatura: 0, cursore: 'blocco', lampeggio: true, tema: 'ailab-scuro', storico: 10000, copiaSelezione: false, grassettoBrillante: true, contrasto: 1 }, chat: { carattere: '', carattereCodice: '', dimensione: 100, larghezza: 780, vista: 'essenziale' } });
  });
  it('Aspetto della chat: caratteri senza virgolette, grandezza fra 80% e 150%, larghezza fra 600 e 1600 px', () => {
    expect(validaPreferenza('chat.carattere', 'Segoe UI, Arial').ok).toBe(true);
    expect(validaPreferenza('chat.carattereCodice', 'x"; }').ok).toBe(false);
    expect(validaPreferenza('chat.dimensione', '160').ok).toBe(false);
    expect(validaPreferenza('chat.dimensione', '112')).toEqual({ ok: true, valore: '110' });
    expect(preferenzeDa({ 'chat.vista': 'dettagliata' }).chat.vista).toBe('dettagliata');
    expect(validaPreferenza('chat.vista', 'altra').ok).toBe(false);
    expect(preferenzeDa({ 'chat.larghezza': '1200', 'chat.dimensione': 'tanto' }).chat).toEqual({ carattere: '', carattereCodice: '', dimensione: 100, larghezza: 1200, vista: 'essenziale' });
  });
  it('Un percorso deve essere completo e portare a un programma; vuoto torna al PATH', () => {
    expect(validaPreferenza('percorso.codex', ' C:\\Strumenti\\codex.cmd ')).toEqual({ ok: true, valore: 'C:\\Strumenti\\codex.cmd' });
    expect(validaPreferenza('percorso.codex', 'codex.cmd').ok).toBe(false);
    expect(validaPreferenza('percorso.codex', 'C:\\Strumenti\\leggimi.txt').ok).toBe(false);
    expect(validaPreferenza('percorso.codex', '')).toEqual({ ok: true, valore: '' });
  });
  it('Carattere senza virgolette, dimensione fra 9 e 24, notifiche si/no', () => {
    expect(validaPreferenza('terminale.carattere', 'Cascadia Mono, Consolas').ok).toBe(true);
    expect(validaPreferenza('terminale.carattere', "x'; }").ok).toBe(false);
    expect(validaPreferenza('terminale.dimensione', '25').ok).toBe(false);
    expect(validaPreferenza('terminale.dimensione', '14')).toEqual({ ok: true, valore: '14' });
    expect(validaPreferenza('notifiche', 'forse').ok).toBe(false);
  });
  it('Claude Code si usa in chat, o nel terminale se lo si sceglie', () => {
    expect(validaPreferenza('claude.interfaccia', 'chat')).toEqual({ ok: true, valore: 'chat' });
    expect(validaPreferenza('claude.interfaccia', 'finestra').ok).toBe(false);
    expect(validaPreferenza('claude.interfaccia', 'terminale')).toEqual({ ok: true, valore: 'terminale' });
    expect(preferenzeDa({ 'claude.interfaccia': 'terminale' }).interfacciaClaude).toBe('terminale');
    expect(preferenzeDa({ 'claude.interfaccia': 'chat' }).interfacciaClaude).toBe('chat');
    expect(preferenzeDa({ 'claude.interfaccia': 'altro' }).interfacciaClaude).toBe('chat');
  });
  it('Il percorso scelto vale solo per gli agenti che lo hanno', () => {
    const p = preferenzeDa({ 'percorso.claude': 'C:\\c\\claude.exe', notifiche: 'no' });
    expect([percorsoScelto(p, 'claude'), percorsoScelto(p, 'codex'), percorsoScelto(p, 'gemini'), p.notifiche]).toEqual(['C:\\c\\claude.exe', undefined, undefined, false]);
  });
});

describe('Profilo del terminale', () => {
  it('Valida e arrotonda i numeri al passo, rifiuta fuori dai limiti e le scelte sconosciute', () => {
    expect(validaPreferenza('terminale.interlinea', '1,23')).toEqual({ ok: true, valore: '1.25' });
    expect(validaPreferenza('terminale.interlinea', '3').ok).toBe(false);
    expect(validaPreferenza('terminale.cursore', 'barra')).toEqual({ ok: true, valore: 'barra' });
    expect(validaPreferenza('terminale.cursore', 'stella').ok).toBe(false);
    expect(validaPreferenza('terminale.tema', 'dracula').ok).toBe(true);
    expect(validaPreferenza('terminale.lampeggio', 'forse').ok).toBe(false);
    expect(validaPreferenza('terminale.storico', '500').ok).toBe(false);
  });
  it('Le preferenze salvate diventano il profilo; un valore rovinato torna al predefinito', () => {
    const t = preferenzeDa({ 'terminale.tema': 'nord', 'terminale.lampeggio': 'no', 'terminale.interlinea': '1.5', 'terminale.cursore': 'boh' }).terminale;
    expect(t).toMatchObject({ tema: 'nord', lampeggio: false, interlinea: 1.5, cursore: 'blocco' });
  });
  it('Ogni tema ammesso dal dominio ha i suoi colori nell interfaccia, con 16 colori ANSI', async () => {
    const { TEMI } = await import('../../src/renderer/temiTerminale');
    expect(Object.keys(TEMI).sort()).toEqual([...TEMI_TERMINALE].sort());
    for (const t of Object.values(TEMI)) expect(t.ansi).toHaveLength(16);
  });
});
