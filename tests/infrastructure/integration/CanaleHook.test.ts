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
});
