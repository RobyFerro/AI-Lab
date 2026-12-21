import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DalHost, EstensioneNelHost } from '../../src/presentation/host-estensioni/Protocollo';
import { installaAilab, Runtime } from '../../src/presentation/host-estensioni/Runtime';

// Il processo delle estensioni senza Electron: estensioni vere scritte in una cartella temporanea,
// caricate con require come nel processo, con i messaggi raccolti in un elenco.

let radice = '';
let togli: () => void = () => undefined;
const dati = new Map<string, Record<string, unknown>>();

function estensione(nome: string, codice: string, opzioni: Partial<EstensioneNelHost> = {}): EstensioneNelHost {
  const cartella = join(radice, nome);
  mkdirSync(cartella, { recursive: true });
  writeFileSync(join(cartella, 'extension.js'), codice);
  return { id: `prova.${nome}`, versione: '1.0.0', cartella, principale: join(cartella, 'extension.js'), allAvvio: true, comandi: [], cartellaDati: join(radice, 'dati', nome), ...opzioni };
}

function runtime() {
  const posta: DalHost[] = [];
  const r = new Runtime({
    posta: (m) => posta.push(m),
    richiedi: (p) => createRequire(p)(p),
    archivio: { leggi: (c) => ({ ...(dati.get(c) ?? {}) }), scrivi: async (c, d) => void dati.set(c, d) },
  });
  togli = installaAilab(r);
  return { r, posta, stati: () => posta.filter((m): m is Extract<DalHost, { tipo: 'stato' }> => m.tipo === 'stato') };
}

beforeEach(() => { radice = mkdtempSync(join(tmpdir(), 'ailab-estensioni-')); dati.clear(); });
afterEach(() => { togli(); rmSync(radice, { recursive: true, force: true }); });

describe('Processo delle estensioni', () => {
  it('Attiva all avvio, registra un comando e lo esegue con la sua API', async () => {
    const { r, stati } = runtime();
    const e = estensione('a', `const ailab = require('ailab');
      exports.activate = (ctx) => { ctx.subscriptions.push(ailab.commands.registerCommand('a.somma', (x, y) => x + y + ':' + ailab.version)); };`);
    await r.avvia('0.4.0', [e]);
    expect(stati()).toEqual([{ tipo: 'stato', id: 'prova.a', stato: 'attiva', motivo: '' }]);
    expect(await r.esegui('a.somma', [2, 3])).toBe('5:0.4.0');
  });

  it('Un errore in activate ferma solo quell estensione', async () => {
    const { r, stati, posta } = runtime();
    const rotta = estensione('rotta', `exports.activate = () => { throw new Error('boom'); };`);
    const buona = estensione('buona', `exports.activate = () => {};`);
    await r.avvia('0.4.0', [rotta, buona]);
    const s = Object.fromEntries(stati().map((m) => [m.id, m.stato]));
    expect(s).toEqual({ 'prova.rotta': 'errore', 'prova.buona': 'attiva' });
    expect(stati().find((m) => m.id === 'prova.rotta')?.motivo).toContain('boom');
    expect(posta.some((m) => m.tipo === 'registro' && m.id === 'prova.rotta' && m.livello === 'errore')).toBe(true);
  });

  it('Un comando avvia l estensione che lo dichiara, se non è ancora partita', async () => {
    const { r, stati } = runtime();
    const e = estensione('pigra', `const ailab = require('ailab');
      exports.activate = () => { ailab.commands.registerCommand('pigra.ciao', () => 'ciao'); };`, { allAvvio: false, comandi: ['pigra.ciao'] });
    await r.avvia('0.4.0', [e]);
    expect(stati().map((m) => m.stato)).toEqual(['in-attesa']);
    expect(await r.esegui('pigra.ciao', [])).toBe('ciao');
    expect(stati().map((m) => m.stato)).toEqual(['in-attesa', 'attiva']);
    await expect(r.esegui('nessuno.comando', [])).rejects.toThrow('non esiste');
  });

  it('Voci di stato: un messaggio per più cambi, via quando si nascondono', async () => {
    const { r, posta } = runtime();
    const e = estensione('voce', `const ailab = require('ailab');
      exports.activate = () => { const v = ailab.window.createStatusBarItem(ailab.StatusBarAlignment.Right, 5);
        v.text = 'Uno'; v.tooltip = 'Suggerimento'; v.command = 'voce.clic'; v.show(); exports.voce = v; };`);
    await r.avvia('0.4.0', [e]);
    await Promise.resolve();
    const voci = posta.filter((m) => m.tipo === 'voce');
    expect(voci).toHaveLength(1);
    expect(voci[0]).toMatchObject({ voce: { id: 'prova.voce', allineamento: 'destra', priorita: 5, testo: 'Uno', suggerimento: 'Suggerimento', comando: 'voce.clic' } });
    (createRequire(e.principale)(e.principale) as { voce: { hide(): void } }).voce.hide();
    await Promise.resolve();
    expect(posta.at(-1)).toMatchObject({ tipo: 'voceVia' });
  });

  it('Domande all utente: messaggio con scelte e scelta da elenco', async () => {
    const { r, posta } = runtime();
    const e = estensione('chiede', `const ailab = require('ailab');
      exports.activate = () => { ailab.commands.registerCommand('chiede.via', async () => {
        const m = await ailab.window.showWarningMessage('Sicuro?', 'Sì', { title: 'No' });
        const s = await ailab.window.showQuickPick([{ label: 'Uno', description: 'primo' }, 'Due'], { placeHolder: 'Scegli' });
        return [m, s]; }); };`);
    await r.avvia('0.4.0', [e]);
    const fatto = r.esegui('chiede.via', []);
    const domanda = async () => { for (let i = 0; i < 20; i++) { const d = posta.filter((m) => m.tipo === 'chiedi').at(-1); if (d) return d; await new Promise((x) => setTimeout(x, 5)); } throw new Error('nessuna domanda'); };
    const d1 = await domanda();
    expect(d1).toMatchObject({ id: 'prova.chiede', domanda: { tipo: 'messaggio', livello: 'avviso', testo: 'Sicuro?', scelte: ['Sì', 'No'] } });
    await r.ricevi({ tipo: 'risposta', richiesta: (d1 as { richiesta: number }).richiesta, valore: 'No' });
    await new Promise((x) => setTimeout(x, 10));
    const d2 = posta.filter((m) => m.tipo === 'chiedi').at(-1)!;
    expect(d2).toMatchObject({ domanda: { tipo: 'scelta', segnaposto: 'Scegli', voci: [{ etichetta: 'Uno', descrizione: 'primo', dettaglio: '' }, { etichetta: 'Due', descrizione: '', dettaglio: '' }] } });
    await r.ricevi({ tipo: 'risposta', richiesta: (d2 as { richiesta: number }).richiesta, valore: 0 });
    expect(await fatto).toEqual([{ title: 'No' }, { label: 'Uno', description: 'primo' }]);
  });

  it('globalState si salva, e ferma chiama deactivate e smonta i subscriptions', async () => {
    const { r, posta } = runtime();
    const e = estensione('dati', `const ailab = require('ailab');
      exports.activate = async (ctx) => { await ctx.globalState.update('conta', (ctx.globalState.get('conta', 0)) + 1);
        ctx.subscriptions.push({ dispose: () => ctx.log.info('smontata') }); };
      exports.deactivate = () => require('ailab').window && console.log === console.log;`);
    await r.avvia('0.4.0', [e]);
    expect(dati.get(e.cartellaDati)).toEqual({ conta: 1 });
    await r.ricevi({ tipo: 'ferma' });
    expect(posta.some((m) => m.tipo === 'registro' && m.testo === 'smontata')).toBe(true);
    expect(posta.at(-1)).toEqual({ tipo: 'fermato' });
  });

  it('require(ailab) fuori da un estensione non va; un comando doppio nemmeno', async () => {
    const { r, stati } = runtime();
    expect(() => createRequire(join(radice, 'x.js'))('ailab')).toThrow('solo dentro');
    const a = estensione('uno', `require('ailab').commands.registerCommand('comune.x', () => 1); exports.activate = () => {};`);
    const b = estensione('due', `exports.activate = () => { require('ailab').commands.registerCommand('comune.x', () => 2); };`);
    await r.avvia('0.4.0', [a, b]);
    expect(stati().find((m) => m.id === 'prova.due')).toMatchObject({ stato: 'errore' });
    expect(await r.esegui('comune.x', [])).toBe(1);
  });

  it('Riconosce l estensione dalla pila, senza confondere cartelle dal nome simile', async () => {
    const { r } = runtime();
    const a = estensione('a', 'exports.activate = () => {};');
    const ab = estensione('ab', 'exports.activate = () => {};');
    await r.avvia('0.4.0', [a, ab]);
    expect(r.estensioneNellaPila(`Error\n    at x (${ab.principale}:1:1)`)).toBe('prova.ab');
    expect(r.estensioneNellaPila(`Error\n    at x (${a.principale}:1:1)`)).toBe('prova.a');
    expect(r.estensioneNellaPila('Error\n    at node:internal')).toBe('');
  });

  it('Il modello di partenza nel repository funziona', async () => {
    const { r, posta, stati } = runtime();
    const cartella = join(import.meta.dirname, '../../estensioni/modello');
    await r.avvia('0.4.0', [{ id: 'me.my-extension', versione: '0.0.1', cartella, principale: join(cartella, 'extension.js'), allAvvio: true, comandi: ['my-extension.hello'], cartellaDati: join(radice, 'modello') }]);
    expect(stati().map((m) => m.stato)).toEqual(['attiva']);
    await Promise.resolve();
    expect(posta.find((m) => m.tipo === 'voce')).toMatchObject({ voce: { testo: 'Hello', comando: 'my-extension.hello' } });
    const fatto = r.esegui('my-extension.hello', []);
    for (let i = 0; i < 20 && !posta.some((m) => m.tipo === 'chiedi'); i++) await new Promise((x) => setTimeout(x, 5));
    const d = posta.find((m) => m.tipo === 'chiedi') as Extract<DalHost, { tipo: 'chiedi' }>;
    expect(d.domanda).toMatchObject({ tipo: 'messaggio', testo: 'Hello from AI Lab 0.4.0 (1)', scelte: ['Again', 'Close'] });
    await r.ricevi({ tipo: 'risposta', richiesta: d.richiesta, valore: 'Close' });
    await fatto;
    expect(dati.get(join(radice, 'modello'))).toEqual({ times: 1 });
  });

  it('Un estensione raggiunta da una giunzione riceve la sua API', async () => {
    const { r, stati } = runtime();
    const vera = estensione('vera', `const ailab = require('ailab');
      exports.activate = () => { ailab.commands.registerCommand('vera.ok', () => 'ok'); };`);
    const giunzione = join(radice, 'giunzione');
    symlinkSync(vera.cartella, giunzione, 'junction');
    await r.avvia('0.4.0', [{ ...vera, cartella: giunzione, principale: join(giunzione, 'extension.js') }]);
    expect(stati().map((m) => m.stato)).toEqual(['attiva']);
    expect(await r.esegui('vera.ok', [])).toBe('ok');
    expect(r.estensioneNellaPila(`at x (${vera.principale}:1:1)`)).toBe('prova.vera');
  });
});
