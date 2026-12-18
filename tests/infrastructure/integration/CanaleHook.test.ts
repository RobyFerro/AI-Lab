import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { EventoAgente } from '../../../src/domain/Sessioni/Policies/CicloStato';
import { SCRIPT_HOOK } from '../../../src/infrastructure/Sessioni/Agenti/HookClaude';
import { CanaleHook } from '../../../src/infrastructure/Sessioni/CanaleHook';

const pulizie: (() => void)[] = [];
afterEach(() => { for (const p of pulizie.splice(0)) p(); });

function lanciaHook(script: string, hook: string, env: Record<string, string>, stdin: string): Promise<void> {
  return new Promise((ok) => {
    const p = spawn(process.execPath, [script, hook], { env: { ...process.env, ...env }, stdio: ['pipe', 'ignore', 'ignore'] });
    p.on('exit', () => ok());
    p.stdin.end(stdin);
  });
}

describe('Hook di Claude Code → AI Lab', () => {
  it('Lo script dell hook porta l evento e il motivo fino al canale; un token sbagliato si ignora', async () => {
    const c = mkdtempSync(join(tmpdir(), 'ade-hook-'));
    const script = join(c, 'ade-hook.cjs');
    writeFileSync(script, SCRIPT_HOOK);
    const ricevuti: [string, EventoAgente][] = [];
    const canale = new CanaleHook((s, e) => ricevuti.push([s, e]));
    await canale.avvia();
    pulizie.push(() => { canale.chiudi(); rmSync(c, { recursive: true, force: true }); });

    await lanciaHook(script, 'Notification', { ADE_PIPE: canale.tubo, ADE_TOKEN: canale.token, ADE_SESSIONE: 's1' }, JSON.stringify({ message: 'Serve il tuo permesso' }));
    await lanciaHook(script, 'Stop', { ADE_PIPE: canale.tubo, ADE_TOKEN: 'sbagliato', ADE_SESSIONE: 's1' }, '{}');
    await new Promise((r) => setTimeout(r, 100));

    expect(ricevuti).toEqual([['s1', { tipo: 'attesa', motivo: 'Serve il tuo permesso' }]]);
  });

  it('Gli hook arrivano anche con una chiamata HTTP locale, in ordine e senza avviare programmi', async () => {
    const ricevuti: [string, EventoAgente][] = [];
    const canale = new CanaleHook((s, e) => ricevuti.push([s, e]));
    await canale.avvia();
    pulizie.push(() => canale.chiudi());
    const base = canale.urlPer('s 1')!;
    expect(base).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/h\/s%201\//);
    const manda = (nome: string, corpo: unknown = {}) => fetch(base + '/' + nome, { method: 'POST', body: JSON.stringify(corpo) });

    const r = await manda('UserPromptSubmit');
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({});
    // Il corpo di PostToolUse può essere enorme: non serve leggerlo per rispondere.
    await manda('PostToolUse', { tool_response: 'x'.repeat(300_000) });
    await manda('Notification', { message: 'Serve il tuo permesso' });
    await manda('Stop');
    await manda('SessionEnd');

    expect(ricevuti).toEqual([
      ['s 1', { tipo: 'prompt' }],
      ['s 1', { tipo: 'strumento' }],
      ['s 1', { tipo: 'attesa', motivo: 'Serve il tuo permesso' }],
      ['s 1', { tipo: 'fine-turno' }],
    ]);
  });

  it('Una chiamata HTTP col token sbagliato, o che non è un hook, non entra', async () => {
    const ricevuti: [string, EventoAgente][] = [];
    const canale = new CanaleHook((s, e) => ricevuti.push([s, e]));
    await canale.avvia();
    pulizie.push(() => canale.chiudi());
    const base = canale.urlPer('s1')!;
    const sbagliato = base.replace(canale.token, 'x'.repeat(32));
    expect((await fetch(sbagliato + '/Stop', { method: 'POST', body: '{}' })).status).toBe(404);
    expect((await fetch(base + '/Stop')).status).toBe(404);
    expect((await fetch(base.replace('/h/', '/altro/') + '/Stop', { method: 'POST', body: '{}' })).status).toBe(404);
    expect(ricevuti).toEqual([]);
    canale.chiudi();
    expect(canale.urlPer('s1')).toBeUndefined();
  });
});
