import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SCRIPT_MCP_BROWSER } from '../../../src/infrastructure/Sessioni/Agenti/McpBrowser';
import { CanaleBrowser } from '../../../src/infrastructure/Sessioni/CanaleBrowser';

describe('Server MCP del browser', () => {
  it('Parla MCP su stdio e gira le chiamate ad AI Lab sulla pipe', async () => {
    const canale = new CanaleBrowser();
    canale.gestore = async (id, strumento, a) => ({ contenuto: [{ type: 'text', text: `${id} ${strumento} ${String(a.url)}` }] });
    await canale.avvia();
    const script = join(mkdtempSync(join(tmpdir(), 'ailab-mcp-')), 'mcp.cjs');
    writeFileSync(script, SCRIPT_MCP_BROWSER);
    const p = spawn(process.execPath, [script, canale.tubo, canale.tokenPer('s1'), 's1']);
    const risposte = new Map<number, any>();
    let buf = '';
    p.stdout.setEncoding('utf8');
    p.stdout.on('data', (c: string) => { buf += c; let i; while ((i = buf.indexOf('\n')) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); risposte.set(m.id, m); } });
    const chiedi = (id: number, method: string, params: object) => p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
    const attendi = async (id: number) => { for (let i = 0; i < 100 && !risposte.has(id); i++) await new Promise((r) => setTimeout(r, 50)); return risposte.get(id); };
    try {
      chiedi(1, 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } });
      expect((await attendi(1)).result.serverInfo.name).toBe('ailab-browser');
      p.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
      chiedi(2, 'tools/list', {});
      expect((await attendi(2)).result.tools.map((t: { name: string }) => t.name)).toContain('navigate');
      chiedi(3, 'tools/call', { name: 'navigate', arguments: { url: 'localhost:1' } });
      expect((await attendi(3)).result.content[0].text).toBe('s1 navigate localhost:1');
      chiedi(4, 'metodo/strano', {});
      expect((await attendi(4)).error.code).toBe(-32601);
    } finally { p.kill(); canale.chiudi(); }
  }, 20000);
});
