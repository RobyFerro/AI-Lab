import { describe, expect, it } from 'vitest';
import { leggiRegistroClaude } from '../../../src/infrastructure/Consumi/LettoreConsumiClaude';
import { nomeModello } from '../../../src/domain/Consumi/Policies/Finestra';

// Registro sintetico, scritto a mano sul formato osservato: nessun dato vero.
const righe = [
  { type: 'user', timestamp: '2026-12-15T10:00:00.000Z', message: { role: 'user', content: 'Aggiungi il carrello' } },
  { type: 'assistant', timestamp: '2026-12-15T10:00:05.000Z', message: { id: 'm1', model: 'claude-opus-5-5', content: [{ type: 'tool_use', name: 'Read', input: { file_path: 'C:/x/src/Carrello.cs' } }], usage: { input_tokens: 10, output_tokens: 100, cache_read_input_tokens: 1000, cache_creation_input_tokens: 50 } } },
  { type: 'assistant', timestamp: '2026-12-15T10:00:06.000Z', message: { id: 'm1', model: 'claude-opus-5-5', content: [{ type: 'text', text: '…' }], usage: { input_tokens: 10, output_tokens: 100, cache_read_input_tokens: 1000, cache_creation_input_tokens: 50 } } },
  { type: 'user', timestamp: '2026-12-15T10:00:07.000Z', message: { role: 'user', content: [{ type: 'tool_result', content: 'ok' }] } },
  { type: 'assistant', timestamp: '2026-12-15T10:00:20.000Z', message: { id: 'm2', model: 'claude-opus-5-5', content: [{ type: 'tool_use', name: 'Bash', input: { command: 'dotnet test\naltro' } }], usage: { input_tokens: 5, output_tokens: 20, cache_read_input_tokens: 2000, cache_creation_input_tokens: 0 } } },
  { type: 'user', timestamp: '2026-12-15T10:05:00.000Z', message: { role: 'user', content: 'grazie' } },
  { type: 'assistant', timestamp: '2026-12-15T10:05:02.000Z', message: { id: 'm3', model: 'claude-opus-5-5', content: [], usage: { input_tokens: 1, output_tokens: 2, cache_read_input_tokens: 3000, cache_creation_input_tokens: 0 } } },
  'riga rovinata',
].map((r) => (typeof r === 'string' ? r : JSON.stringify(r))).join('\n');

describe('Registro di Claude Code', () => {
  const c = leggiRegistroClaude(righe, '2026-12-15');
  it('Conta i turni dalle richieste dell utente, non dai risultati degli strumenti', () => {
    expect(c.turni).toBe(2);
  });
  it('Somma l uso una volta per messaggio, anche se il messaggio è spezzato su più righe', () => {
    expect([c.ingresso, c.uscita, c.cacheLetta, c.cacheScritta]).toEqual([16, 122, 6000, 50]);
  });
  it('Ogni giorno ha le sue misure: oggi è uno di loro, un giorno senza lavoro è vuoto', () => {
    expect(c.perGiorno['2026-12-15']).toEqual(c.oggi);
    expect(c.oggi.turni).toBe(2);
    expect(leggiRegistroClaude(righe, '2026-12-16').oggi).toEqual({ token: 0, durata: 0, turni: 0, cacheLetta: 0 });
  });
  it('Il contesto è quello dell ultima risposta', () => {
    expect(c.contesto).toBe(3001);
  });
  it('Le azioni portano il nome dello strumento e un dettaglio breve', () => {
    expect(c.azioni.map((a) => [a.strumento, a.dettaglio])).toEqual([['Read', 'Carrello.cs'], ['Bash', 'dotnet test']]);
  });
  it('La durata di un turno va dalla richiesta all ultima risposta', () => {
    expect(c.durataTurni).toEqual([20_000, 2_000]);
  });
  it('Il nome del modello si legge come lo scrive Anthropic', () => {
    expect(nomeModello(c.modello)).toBe('Opus 5.5');
  });
});

describe('Commit fatti da Claude Code', () => {
  const reg = [
    { type: 'assistant', timestamp: '2026-12-15T11:00:00.000Z', message: { id: 'a1', content: [{ type: 'tool_use', id: 'tu1', name: 'Bash', input: { command: 'git add -A && git commit -m "Sconti"' } }] } },
    { type: 'user', timestamp: '2026-12-15T11:00:02.000Z', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'tu1', content: '[ade/sconti 0abc123] Sconti\n 2 files changed' }] } },
    { type: 'assistant', timestamp: '2026-12-15T11:01:00.000Z', message: { id: 'a2', content: [{ type: 'tool_use', id: 'tu2', name: 'Bash', input: { command: 'git commit -m vuoto' } }] } },
    { type: 'user', timestamp: '2026-12-15T11:01:01.000Z', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'tu2', is_error: true, content: 'nothing to commit' }] } },
    { type: 'assistant', timestamp: '2026-12-15T11:01:30.000Z', message: { id: 'a4', content: [{ type: 'tool_use', id: 'tu4', name: 'PowerShell', input: { command: 'git add -A; git commit -m x' } }] } },
    { type: 'user', timestamp: '2026-12-15T11:01:31.000Z', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'tu4', content: '[main 7777777] x' }] } },
    { type: 'assistant', timestamp: '2026-12-15T11:02:00.000Z', message: { id: 'a3', content: [{ type: 'tool_use', id: 'tu3', name: 'Bash', input: { command: 'cat note.txt' } }] } },
    { type: 'user', timestamp: '2026-12-15T11:02:01.000Z', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'tu3', content: [{ type: 'text', text: '[main 1111111] finto, scritto in un file' }] }] } },
  ].map((r) => JSON.stringify(r)).join('\n');
  it('Prende solo l hash dei git commit riusciti, non testo simile in altri comandi', () => {
    expect(leggiRegistroClaude(reg, '2026-12-15').commitFatti).toEqual(['0abc123', '7777777']);
  });
});

describe('Subagent e workflow nel registro', () => {
  const r = (o: object) => JSON.stringify(o);
  const principale = [
    r({ type: 'user', timestamp: '2026-12-15T10:00:00Z', message: { role: 'user', content: 'primo' } }),
    r({ type: 'assistant', timestamp: '2026-12-15T10:00:05Z', message: { id: 'm1', model: 'claude-opus-5-5', usage: { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 100, cache_creation_input_tokens: 0 }, content: [] } }),
    r({ type: 'user', timestamp: '2026-12-15T11:00:00Z', message: { role: 'user', content: 'secondo' } }),
    r({ type: 'assistant', timestamp: '2026-12-15T11:00:05Z', message: { id: 'm2', model: 'claude-opus-5-5', usage: { input_tokens: 20, output_tokens: 5, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 }, content: [] } }),
  ].join('\n');
  const sub = [
    r({ type: 'user', isSidechain: true, timestamp: '2026-12-15T10:00:10Z', message: { role: 'user', content: 'compito' } }),
    r({ type: 'assistant', isSidechain: true, timestamp: '2026-12-15T10:00:20Z', message: { id: 's1', model: 'claude-haiku-5-5', usage: { input_tokens: 1000, output_tokens: 50, cache_read_input_tokens: 7, cache_creation_input_tokens: 0 }, content: [{ type: 'tool_use', id: 't1', name: 'Edit', input: { file_path: 'C:\\p\\b.cs' } }] } }),
    r({ type: 'assistant', isSidechain: true, timestamp: '2026-12-15T10:00:21Z', message: { id: 's1', usage: { input_tokens: 1000, output_tokens: 50 }, content: [] } }),
  ].join('\n');

  it('I token dei subagent si sommano al turno in cui hanno lavorato; turni, modello e contesto restano della conversazione', () => {
    const c = leggiRegistroClaude(principale, '2026-12-15', [sub, '']);
    expect([c.turni, c.ingresso, c.uscita, c.cacheLetta, c.modello, c.contesto]).toEqual([2, 1030, 60, 107, 'claude-opus-5-5', 20]);
    expect(c.perTurno).toEqual([1065, 25]);
    expect(c.subagenti).toEqual({ numero: 1, token: 1050 });
    expect(c.fileToccati).toEqual(['C:\\p\\b.cs']);
    expect(c.oggi.token).toBe(1090);
  });
  it('Senza registri dei subagent il conto non cambia', () => {
    expect(leggiRegistroClaude(principale, '2026-12-15').subagenti).toEqual({ numero: 0, token: 0 });
  });
});
