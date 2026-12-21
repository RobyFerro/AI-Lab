import { describe, expect, it } from 'vitest';
import { comandoInScrittura, filtraComandi, livelliEffort, menzione, modalitaOfferte, modelloInUso, rispostaInMarkdown } from '../../src/renderer/chatScrittura';

describe('Risposte ai comandi', () => {
  it('Il testo da terminale (/config) resta com’è; titoli e tabelle (/context) sono Markdown', () => {
    expect(rispostaInMarkdown('Usage: /config key=value [key=value ...]\n  autoCompact=true|false\n  editor=normal|vim')).toBe(false);
    expect(rispostaInMarkdown('30 MCP servers: 10 connected. Use `/mcp` in the terminal for details.')).toBe(false);
    expect(rispostaInMarkdown('## Context Usage\n\n| Category | Tokens |\n|---|---|\n| System | 3.6k |')).toBe(true);
    expect(rispostaInMarkdown('**Model:** Haiku')).toBe(true);
  });
});

const comando = (nome: string, alias: string[] = [], argomenti = '') => ({ nome, descrizione: 'fa ' + nome, argomenti, alias });
const COMANDI = [comando('context'), comando('compact', [], '[istruzioni]'), comando('model', [], '[modello]'), comando('model-info'), comando('usage', ['cost']), comando('attrezzi:compila'), comando('recompact')];

describe('Scrivere a Claude: comandi con la barra', () => {
  it('Si sta scrivendo un comando finché dopo la barra non c è uno spazio', () => {
    expect(comandoInScrittura('/')).toBe('');
    expect(comandoInScrittura('/comp')).toBe('comp');
    expect(comandoInScrittura('/attrezzi:comp')).toBe('attrezzi:comp');
    expect(comandoInScrittura('/compact ')).toBeNull();
    expect(comandoInScrittura('/model sonnet')).toBeNull();
    expect(comandoInScrittura('guarda /etc')).toBeNull();
    expect(comandoInScrittura('/etc/hosts')).toBeNull();
    expect(comandoInScrittura('')).toBeNull();
  });
  it('La barra da sola li propone tutti, nell ordine di Claude Code', () => {
    expect(filtraComandi(COMANDI, '').map((c) => c.nome)).toEqual(COMANDI.map((c) => c.nome));
    expect(filtraComandi(COMANDI, '', 2)).toHaveLength(2);
  });
  it('Prima chi comincia così, poi i comandi dei plugin e gli altri nomi, poi chi lo contiene', () => {
    expect(filtraComandi(COMANDI, 'co').map((c) => c.nome)).toEqual(['context', 'compact', 'usage', 'attrezzi:compila', 'recompact']);
    expect(filtraComandi(COMANDI, 'COMP').map((c) => c.nome)).toEqual(['compact', 'attrezzi:compila', 'recompact']);
    expect(filtraComandi(COMANDI, 'zzz')).toEqual([]);
  });
  it('Il comando che si chiama proprio così viene per primo: Invio manda quello', () => {
    const lista = [comando('model-info'), comando('model')];
    expect(filtraComandi(lista, 'model').map((c) => c.nome)).toEqual(['model', 'model-info']);
  });
});

describe('Scrivere a Claude: file citati', () => {
  const cartella = 'C:\\lavoro\\progetto';
  it('Un file della cartella della sessione si cita da lì in giù', () => {
    expect(menzione('C:\\lavoro\\progetto\\src\\a.ts', cartella)).toBe('@src/a.ts');
    expect(menzione('c:/LAVORO/progetto/nota.txt', cartella + '\\')).toBe('@nota.txt');
  });
  it('Fuori dalla cartella, o con spazi nel nome, si cita intero e fra virgolette', () => {
    expect(menzione('C:\\altrove\\b.txt', cartella)).toBe('@"C:\\altrove\\b.txt"');
    expect(menzione('C:\\lavoro\\progetto\\note di oggi.md', cartella)).toBe('@"C:\\lavoro\\progetto\\note di oggi.md"');
    expect(menzione('C:\\lavoro\\progetto-due\\c.txt', cartella)).toBe('@"C:\\lavoro\\progetto-due\\c.txt"');
    expect(menzione('C:\\altrove\\b.txt', '')).toBe('@"C:\\altrove\\b.txt"');
  });
});

describe('Scrivere a Claude: modello, effort e modalità fra cui scegliere', () => {
  const modello = (valore: string, id: string, effort: string[] = [], auto = false) => ({ valore, id, nome: valore, effort, auto, passato: false });
  const modelli = [modello('default', 'modello-grande', ['low', 'high'], true), modello('grande', 'modello-grande', ['low', 'high', 'max'], true), modello('piccolo', 'modello-piccolo')];
  const MODALITA = ['default', 'acceptEdits', 'plan', 'auto', 'dontAsk'];
  it('Il modello in uso è la voce che porta a quel modello; «default» solo se non ce n è un altra', () => {
    expect(modelloInUso({ modello: 'modello-grande', modelli })?.valore).toBe('grande');
    expect(modelloInUso({ modello: 'modello-grande', modelli: [modelli[0]!] })?.valore).toBe('default');
    expect(modelloInUso({ modello: 'sconosciuto', modelli })).toBeUndefined();
  });
  it('I livelli di effort sono quelli del modello in uso; nessuno se non ne ha o non lo si riconosce', () => {
    expect(livelliEffort({ modello: 'modello-grande', modelli })).toEqual(['low', 'high', 'max']);
    expect(livelliEffort({ modello: 'modello-piccolo', modelli })).toEqual([]);
    expect(livelliEffort({ modello: 'sconosciuto', modelli })).toEqual([]);
  });
  it('«auto» si offre solo se il modello la regge; la modalità in uso resta in elenco anche se non si potrebbe sceglierla', () => {
    expect(modalitaOfferte({ modello: 'modello-grande', modelli, modalita: 'default' }, MODALITA)).toEqual(MODALITA);
    expect(modalitaOfferte({ modello: 'modello-piccolo', modelli, modalita: 'default' }, MODALITA)).toEqual(['default', 'acceptEdits', 'plan', 'dontAsk']);
    expect(modalitaOfferte({ modello: 'modello-piccolo', modelli, modalita: 'auto' }, MODALITA)).toEqual(MODALITA);
    expect(modalitaOfferte({ modello: 'modello-piccolo', modelli, modalita: 'bypassPermissions' }, MODALITA)).toEqual(['default', 'acceptEdits', 'plan', 'dontAsk', 'bypassPermissions']);
  });
});
