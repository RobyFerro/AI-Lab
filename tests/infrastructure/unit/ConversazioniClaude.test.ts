import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { LettoreConversazioniClaude, nomeCartellaRegistri, TESTA_REGISTRO } from '../../../src/infrastructure/Consumi/LettoreConversazioniClaude';

// Registri sintetici scritti a mano, nel formato osservato.
describe('Conversazioni di Claude Code su disco', () => {
  const radice = mkdtempSync(join(tmpdir(), 'ade-conv-'));
  afterAll(() => rmSync(radice, { recursive: true, force: true }));
  const cartella = 'C:\\Lavoro\\negozio';
  const riga = (o: object) => JSON.stringify(o);
  it('Il nome della cartella dei registri cambia ogni carattere non alfanumerico in «-»', () => {
    expect(nomeCartellaRegistri(cartella)).toBe('C--Lavoro-negozio');
  });
  it('Elenca le conversazioni della cartella con titolo e date, e scarta quelle di un altra cartella o senza risposta', async () => {
    const dir = join(radice, 'C--Lavoro-negozio');
    mkdirSync(dir);
    writeFileSync(join(dir, 'a1.jsonl'), [riga({ type: 'user', cwd: cartella, timestamp: '2026-12-15T10:00:00Z', message: { role: 'user', content: 'Aggiungi   lo sconto' } }), riga({ type: 'assistant', timestamp: '2026-12-15T10:01:00Z', message: { id: 'm', content: [] } })].join('\n'));
    writeFileSync(join(dir, 'b2.jsonl'), riga({ type: 'user', cwd: 'C:\\Lavoro\\negozio-vecchio', timestamp: '2026-12-15T10:00:00Z', message: { role: 'user', content: 'altro' } }));
    writeFileSync(join(dir, 'c3.jsonl'), riga({ type: 'summary', summary: 'x' }));
    const l = new LettoreConversazioniClaude(radice);
    const r = await l.elenca(cartella);
    expect(r.map((c) => [c.id, c.titolo, c.inizio])).toEqual([['a1', 'Aggiungi lo sconto', '2026-12-15T10:00:00Z']]);
    expect(typeof r[0]!.ultimo).toBe('string');
  });
  it('Trova anche le conversazioni dei worktree dentro la cartella (anche rimossi), con la cartella da cui riprenderle', async () => {
    const wt = cartella + '\\.claude\\worktrees\\sconti';
    const dir = join(radice, nomeCartellaRegistri(wt));
    mkdirSync(dir);
    writeFileSync(join(dir, 'w1.jsonl'), [riga({ type: 'user', cwd: cartella, timestamp: '2026-12-15T11:00:00Z', message: { role: 'user', content: 'Nel worktree' } }), riga({ type: 'user', cwd: wt, timestamp: '2026-12-15T11:00:01Z', message: { role: 'user', content: 'x' } }), riga({ type: 'assistant', timestamp: '2026-12-15T11:01:00Z', message: { id: 'm2', content: [] } })].join('\n'));
    const altro = join(radice, 'C--Lavoro-negozio-vecchio');
    mkdirSync(altro);
    writeFileSync(join(altro, 'v1.jsonl'), [riga({ type: 'user', cwd: 'C:\\Lavoro\\negozio-vecchio', message: { role: 'user', content: 'no' } }), riga({ type: 'assistant', message: { id: 'm3', content: [] } })].join('\n'));
    const r = await new LettoreConversazioniClaude(radice).elenca(cartella);
    expect(r.map((c) => [c.id, c.cartella]).sort()).toEqual([['a1', cartella], ['w1', wt]]);
  });
  it('Una conversazione aperta con un comando (testo tra parentesi angolari) c è, senza titolo', async () => {
    const dir = join(radice, 'C--Lavoro-comandi');
    mkdirSync(dir);
    writeFileSync(join(dir, 'k1.jsonl'), [riga({ type: 'user', cwd: 'C:\\Lavoro\\comandi', message: { role: 'user', content: '<command-name>/init</command-name>' } }), riga({ type: 'assistant', message: { id: 'm', content: [] } })].join('\n'));
    const r = await new LettoreConversazioniClaude(radice).elenca('C:\\Lavoro\\comandi');
    expect(r.map((c) => [c.id, c.titolo])).toEqual([['k1', '(senza testo)']]);
  });
  it('Di un registro enorme legge solo l inizio: titolo e cartella bastano, anche se la risposta arriva dopo', async () => {
    const dir = join(radice, 'C--Lavoro-grande');
    mkdirSync(dir);
    const lunga = riga({ type: 'user', isMeta: true, cwd: 'C:\\Lavoro\\grande', message: { role: 'user', content: 'x'.repeat(TESTA_REGISTRO) } });
    writeFileSync(join(dir, 'g1.jsonl'), [riga({ type: 'user', cwd: 'C:\\Lavoro\\grande', timestamp: '2026-12-14T08:00:00Z', message: { role: 'user', content: 'Rifai il listino' } }), lunga, riga({ type: 'assistant', message: { id: 'm', content: [] } })].join('\n'));
    const r = await new LettoreConversazioniClaude(radice).elenca('C:\\Lavoro\\grande');
    expect(r.map((c) => [c.id, c.titolo, c.cartella])).toEqual([['g1', 'Rifai il listino', 'C:\\Lavoro\\grande']]);
  });
});
