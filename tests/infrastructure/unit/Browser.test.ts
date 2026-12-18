import { describe, expect, it } from 'vitest';
import { Sessione } from '../../../src/domain/Sessioni/Aggregates/Sessione';
import { comandoAgente } from '../../../src/infrastructure/Sessioni/Agenti/ComandoAgente';
import { argomentiMcpCodex, configMcpClaude, istruzioniMcp, PERMESSI_BROWSER, STRUMENTI_BROWSER, strumentiPer } from '../../../src/infrastructure/Sessioni/Agenti/McpBrowser';
import { impostazioniHook } from '../../../src/infrastructure/Sessioni/Agenti/HookClaude';
import { accettaPilota, leggiVersione } from '../../../src/infrastructure/Sessioni/Agenti/VersioneClaude';
import { GRAMMATICA } from '../../../src/presentation/browser/Passi';
import { CanaleBrowser } from '../../../src/infrastructure/Sessioni/CanaleBrowser';
import { normalizzaIndirizzo } from '../../../src/presentation/browser/Indirizzi';

const contesto = { eseguibile: 'C:\\Programmi\\AI Lab\\AI Lab.exe', script: 'C:\\tmp\\ailab-browser-mcp.cjs', tubo: '\\\\.\\pipe\\ailab-browser-1', token: 'abc', sessione: 's1', profilo: 'completo' as const };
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
    expect(s.args).toEqual(['C:/tmp/ailab-browser-mcp.cjs', contesto.tubo, 'abc', 's1', 'completo']);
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

  it('browser_task è il primo strumento che una sessione Claude vede; Codex e il pilota non lo hanno', () => {
    expect(strumentiPer('completo')[0]).toBe('browser_task');
    expect(strumentiPer('completo')).toHaveLength(STRUMENTI_BROWSER.length);
    expect(strumentiPer('diretto')).not.toContain('browser_task');
    expect(strumentiPer('diretto')).toContain('javascript_tool');
    expect(strumentiPer('pilota')).not.toContain('browser_task');
  });
  it('Il pilota, che gira senza chiedere, non ha javascript_tool; e nessuna sessione lo usa senza chiedere', () => {
    expect(strumentiPer('pilota')).not.toContain('javascript_tool');
    expect(strumentiPer('pilota')).toContain('browser_act');
    expect(PERMESSI_BROWSER).toContain('mcp__ailab-browser__browser_task');
    expect(PERMESSI_BROWSER).not.toContain('mcp__ailab-browser__javascript_tool');
    expect(PERMESSI_BROWSER.every((t) => t.startsWith('mcp__ailab-browser__'))).toBe(true);
  });
  it('Le istruzioni parlano di browser_task solo a chi lo ha; al pilota basta il suo prompt', () => {
    expect(istruzioniMcp('completo')).toContain('browser_task');
    expect(istruzioniMcp('diretto')).not.toContain('browser_task');
    expect(istruzioniMcp('diretto')).toContain('browser_act');
    expect(istruzioniMcp('pilota')).toBe('');
  });
  it('Le impostazioni concedono gli strumenti del browser senza togliere hook ed env', () => {
    const s = JSON.parse(impostazioniHook('node', 'h.cjs', { A: '1' }, ['mcp__ailab-browser__read_page']));
    expect(s.permissions.allow).toEqual(['mcp__ailab-browser__read_page']);
    expect(s.env).toEqual({ A: '1' });
    expect(Object.keys(s.hooks).length).toBeGreaterThan(0);
    expect(JSON.parse(impostazioniHook('node', 'h.cjs')).permissions).toBeUndefined();
  });
  it('Il pilota solo dalla versione di Claude Code con cui è provato', () => {
    expect(leggiVersione('2.1.352 (Claude Code)')).toEqual([2, 1, 352]);
    expect(accettaPilota([2, 1, 352])).toBe(true);
    expect(accettaPilota([2, 1, 351])).toBe(false);
    expect(accettaPilota([2, 2, 0])).toBe(true);
    expect(accettaPilota([1, 9, 999])).toBe(false);
    expect(accettaPilota(leggiVersione('boh'))).toBe(false);
  });
  it('La descrizione di browser_act elenca tutti i comandi che il lettore capisce', () => {
    const d = STRUMENTI_BROWSER.find((s) => s.name === 'browser_act')!.description;
    for (const riga of GRAMMATICA.split('\n')) expect(d).toContain(riga.split(/\s{2,}|\s\(/)[0]!.trim());
  });
});
