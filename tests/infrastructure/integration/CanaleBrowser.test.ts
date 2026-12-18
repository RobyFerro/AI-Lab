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

  /** Avvia il server MCP con un profilo e restituisce come parlargli. */
  async function server(canale: CanaleBrowser, profilo: string) {
    const script = join(mkdtempSync(join(tmpdir(), 'ailab-mcp-')), 'mcp.cjs');
    writeFileSync(script, SCRIPT_MCP_BROWSER);
    const p = spawn(process.execPath, [script, canale.tubo, canale.tokenPer('s1'), 's1', profilo]);
    const risposte = new Map<number, any>();
    let buf = '';
    p.stdout.setEncoding('utf8');
    p.stdout.on('data', (c: string) => { buf += c; let i; while ((i = buf.indexOf('\n')) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); risposte.set(m.id, m); } });
    return {
      p,
      risposte,
      manda: (m: object) => p.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...m }) + '\n'),
      attendi: async (id: number) => { for (let i = 0; i < 100 && !risposte.has(id); i++) await new Promise((r) => setTimeout(r, 50)); return risposte.get(id); },
    };
  }

  it('Ogni profilo vede i suoi strumenti: il pilota non ha browser_task né javascript_tool, e non può chiamarli lo stesso', async () => {
    const canale = new CanaleBrowser();
    const chiamati: string[] = [];
    canale.gestore = async (_id, strumento) => { chiamati.push(strumento); return { contenuto: [{ type: 'text', text: 'ok' }] }; };
    await canale.avvia();
    const completo = await server(canale, 'completo');
    const pilota = await server(canale, 'pilota');
    const vecchio = await server(canale, 'claude');
    try {
      const nomi = async (s: Awaited<ReturnType<typeof server>>) => { s.manda({ id: 1, method: 'tools/list', params: {} }); return (await s.attendi(1)).result.tools.map((t: { name: string }) => t.name) as string[]; };
      expect((await nomi(completo))[0]).toBe('browser_task');
      const delPilota = await nomi(pilota);
      expect(delPilota).not.toContain('browser_task');
      expect(delPilota).not.toContain('javascript_tool');
      expect(delPilota).toContain('browser_act');
      // Un profilo che il server non conosce (una versione precedente di AI Lab) vale come quello senza pilota.
      expect(await nomi(vecchio)).not.toContain('browser_task');
      completo.manda({ id: 2, method: 'initialize', params: {} });
      pilota.manda({ id: 2, method: 'initialize', params: {} });
      expect((await completo.attendi(2)).result.instructions).toContain('browser_task');
      expect((await pilota.attendi(2)).result.instructions).toBe('');
      pilota.manda({ id: 3, method: 'tools/call', params: { name: 'javascript_tool', arguments: { text: '1' } } });
      pilota.manda({ id: 4, method: 'tools/call', params: { name: 'browser_task', arguments: { goal: 'x' } } });
      expect((await pilota.attendi(3)).result.isError).toBe(true);
      expect((await pilota.attendi(4)).result.isError).toBe(true);
      pilota.manda({ id: 5, method: 'tools/call', params: { name: 'find', arguments: { query: 'x' } } });
      expect((await pilota.attendi(5)).result.content[0].text).toBe('ok');
      expect(chiamati).toEqual(['find']);
    } finally { completo.p.kill(); pilota.p.kill(); vecchio.p.kill(); canale.chiudi(); }
  }, 20000);

  it('Se l agente annulla la chiamata, o il suo server muore, AI Lab lo viene a sapere e non risponde a vuoto', async () => {
    const canale = new CanaleBrowser();
    const arrivate: string[] = [];
    const abbandonate: string[] = [];
    canale.gestore = (_id, strumento, _a, abbandono) => new Promise((ok) => {
      arrivate.push(strumento);
      abbandono.addEventListener('abort', () => { abbandonate.push(strumento); ok({ errore: 'abbandonata' }); });
    });
    await canale.avvia();
    const s = await server(canale, 'completo');
    const t = await server(canale, 'completo');
    const finche = async (lista: string[], n: number) => { for (let i = 0; i < 200 && lista.length < n; i++) await new Promise((r) => setTimeout(r, 50)); };
    try {
      s.manda({ id: 7, method: 'tools/call', params: { name: 'browser_task', arguments: { goal: 'lungo' } } });
      // Prima la chiamata deve essere arrivata ad AI Lab: annullarla mentre il server sta ancora partendo non proverebbe nulla.
      await finche(arrivate, 1);
      expect(abbandonate).toEqual([]);
      s.manda({ method: 'notifications/cancelled', params: { requestId: 7, reason: 'AbortError' } });
      await finche(abbandonate, 1);
      expect(abbandonate).toEqual(['browser_task']);
      await new Promise((r) => setTimeout(r, 200));
      expect(s.risposte.has(7)).toBe(false);
      t.manda({ id: 8, method: 'tools/call', params: { name: 'navigate', arguments: { url: 'x' } } });
      await finche(arrivate, 2);
      t.p.kill();
      await finche(abbandonate, 2);
      expect(abbandonate).toEqual(['browser_task', 'navigate']);
    } finally { s.p.kill(); t.p.kill(); canale.chiudi(); }
  }, 20000);
});
