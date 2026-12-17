import { describe, expect, it } from 'vitest';
import { Sessione } from '../../../src/domain/Sessioni/Aggregates/Sessione';
import { comandoAgente } from '../../../src/infrastructure/Sessioni/Agenti/ComandoAgente';
import { argomentiMcpCodex, configMcpClaude, STRUMENTI_BROWSER } from '../../../src/infrastructure/Sessioni/Agenti/McpBrowser';
import { CanaleBrowser } from '../../../src/infrastructure/Sessioni/CanaleBrowser';
import { normalizzaIndirizzo } from '../../../src/presentation/browser/Indirizzi';

const contesto = { eseguibile: 'C:\\Programmi\\AI Lab\\AI Lab.exe', script: 'C:\\tmp\\ailab-browser-mcp.cjs', tubo: '\\\\.\\pipe\\ailab-browser-1', token: 'abc', sessione: 's1' };
const sessione = (agente: string) =>
  Sessione.ricostruisci({ id: 's1', idProgetto: 'p', nome: 'n', agente, cartella: 'C:\\p', idConversazione: 'conv-1', modello: '', argomenti: '', giaAvviata: false, stato: 'mai-avviata', statoDal: '', motivo: undefined, creataIl: '' });

describe('Browser di AI Lab per gli agenti', () => {
  it('Claude Code riceve il server MCP prima di --settings, che chiude l elenco di --mcp-config', () => {
    expect(comandoAgente(sessione('claude'), { riprendi: false, fileImpostazioniClaude: 'f.json', fileMcpClaude: 'm.json' }).argomenti)
      .toEqual(['--session-id', 'conv-1', '--mcp-config', 'm.json', '--settings', 'f.json']);
  });
  it('La configurazione per Claude avvia AI Lab come Node, con la chiave della sessione', () => {
    const s = JSON.parse(configMcpClaude(contesto)).mcpServers['ailab-browser'];
    expect(s.command).toBe('C:/Programmi/AI Lab/AI Lab.exe');
    expect(s.args).toEqual(['C:/tmp/ailab-browser-mcp.cjs', contesto.tubo, 'abc', 's1']);
    expect(s.env).toEqual({ ELECTRON_RUN_AS_NODE: '1' });
  });
  it('Codex riceve gli override -c in TOML; nessuno se un percorso ha un apice', () => {
    const a = argomentiMcpCodex(contesto);
    expect(a[1]).toBe("mcp_servers.ailab_browser.command='C:/Programmi/AI Lab/AI Lab.exe'");
    expect(comandoAgente(sessione('codex'), { riprendi: false, fileImpostazioniClaude: 'f.json', argomentiCodex: a }).argomenti.slice(0, 4)).toEqual(['/d', '/c', 'codex', '-c']);
    expect(argomentiMcpCodex({ ...contesto, script: "C:\\l'uno\\x.cjs" })).toEqual([]);
  });
  it('Gli strumenti hanno nomi unici e uno schema', () => {
    const nomi = STRUMENTI_BROWSER.map((s) => s.name);
    expect(new Set(nomi).size).toBe(nomi.length);
    for (const s of STRUMENTI_BROWSER) expect(s.inputSchema.type).toBe('object');
  });
  it('Una sessione non può comandare il browser di un altra: la chiave vale per una sola sessione', async () => {
    const c = new CanaleBrowser();
    const chiamate: string[] = [];
    c.gestore = async (id, strumento) => { chiamate.push(id + ':' + strumento); return { contenuto: [] }; };
    expect(await c.rispondi(JSON.stringify({ token: c.tokenPer('a'), sessione: 'a', strumento: 'leggi' }))).toEqual({ contenuto: [] });
    expect((await c.rispondi(JSON.stringify({ token: c.tokenPer('a'), sessione: 'b', strumento: 'leggi' }))).errore).toBe('Richiesta non autorizzata.');
    expect((await c.rispondi('non json')).errore).toBe('Richiesta non valida.');
    expect(chiamate).toEqual(['a:leggi']);
  });
  it('Solo pagine web: http e https, con localhost in chiaro', () => {
    expect(normalizzaIndirizzo('localhost:5173')).toBe('http://localhost:5173');
    expect(normalizzaIndirizzo('example.com/x')).toBe('https://example.com/x');
    expect(normalizzaIndirizzo('https://a.it')).toBe('https://a.it');
    expect(normalizzaIndirizzo('file:///C:/Windows/win.ini')).toBeNull();
    expect(normalizzaIndirizzo('javascript:alert(1)')).toBeNull();
    expect(normalizzaIndirizzo('due parole')).toBeNull();
  });
});
