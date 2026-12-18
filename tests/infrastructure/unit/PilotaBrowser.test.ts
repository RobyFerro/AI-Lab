import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PROMPT_PILOTA } from '../../../src/infrastructure/Sessioni/Agenti/McpBrowser';
import { argomentiPilota, PilotaBrowser, type AscoltoPilota, type LanciaPilota } from '../../../src/infrastructure/Sessioni/Agenti/PilotaBrowser';

interface Lancio { argomenti: readonly string[]; ascolto: AscoltoPilota; scritte: string[]; chiuso: boolean }

/** Un Claude Code finto: registra cosa riceve e lascia al test il compito di rispondere. */
function finto(limiti = { compitoMs: 5000, ozioMs: 5000, contesto: 1000 }) {
  const lanci: Lancio[] = [];
  const lancia: LanciaPilota = (_avvio, argomenti, _cartella, ascolto) => {
    const l: Lancio = { argomenti, ascolto, scritte: [], chiuso: false };
    lanci.push(l);
    return { scrivi: (r) => { l.scritte.push(r); }, chiudi: () => { l.chiuso = true; } };
  };
  const cartella = mkdtempSync(join(tmpdir(), 'ailab-pilota-'));
  const pilota = new PilotaBrowser(cartella, lancia, limiti);
  pilota.registra('s1', { programma: 'claude', fileMcp: 'p.mcp.json', ambiente: {} });
  return { pilota, lanci, cartella };
}
const risultato = (testo: string, extra: object = {}) => JSON.stringify({ type: 'result', subtype: 'success', is_error: false, result: testo, ...extra });
const risposta = (token: number) => JSON.stringify({ type: 'assistant', message: { usage: { input_tokens: token, output_tokens: 0 } } });

describe('Pilota del browser', () => {
  it('Gira su Haiku, coi soli strumenti del browser, senza impostazioni che porterebbero gli hook della sessione', () => {
    const a = argomentiPilota('p.mcp.json', 'prompt.txt');
    expect(a.slice(a.indexOf('--model'), a.indexOf('--model') + 2)).toEqual(['--model', 'haiku']);
    expect(a.slice(a.indexOf('--tools'), a.indexOf('--tools') + 2)).toEqual(['--tools', '']);
    expect(a.slice(a.indexOf('--setting-sources'), a.indexOf('--setting-sources') + 2)).toEqual(['--setting-sources', '']);
    expect(a.slice(a.indexOf('--allowedTools'), a.indexOf('--allowedTools') + 2)).toEqual(['--allowedTools', 'mcp__ailab-browser']);
    expect(a).toContain('--strict-mcp-config');
    expect(a).not.toContain('--settings');
  });

  it('Parte al primo obiettivo, risponde col resoconto e resta acceso per il successivo', async () => {
    const { pilota, lanci, cartella } = finto();
    expect(lanci).toHaveLength(0);
    const primo = pilota.esegui('s1', 'Goal: uno');
    expect(lanci).toHaveLength(1);
    expect(JSON.parse(lanci[0]!.scritte[0]!)).toEqual({ type: 'user', message: { role: 'user', content: 'Goal: uno' } });
    expect(readFileSync(lanci[0]!.argomenti[lanci[0]!.argomenti.indexOf('--system-prompt-file') + 1]!, 'utf8')).toBe(PROMPT_PILOTA);
    expect(lanci[0]!.argomenti[lanci[0]!.argomenti.indexOf('--system-prompt-file') + 1]!.startsWith(cartella)).toBe(true);
    lanci[0]!.ascolto.riga(risultato('fatto uno'));
    expect(await primo).toEqual({ testo: 'fatto uno' });
    const secondo = pilota.esegui('s1', 'Goal: due');
    lanci[0]!.ascolto.riga(risultato('fatto due'));
    expect(await secondo).toEqual({ testo: 'fatto due' });
    expect(lanci).toHaveLength(1);
    pilota.chiudiTutti();
    expect(lanci[0]!.chiuso).toBe(true);
  });

  it('Si può accendere prima che serva: il primo obiettivo trova il processo già pronto', async () => {
    const { pilota, lanci } = finto();
    pilota.scalda('s1');
    pilota.scalda('s1');
    expect(lanci).toHaveLength(1);
    const p = pilota.esegui('s1', 'Goal');
    expect(lanci).toHaveLength(1);
    lanci[0]!.ascolto.riga(risultato('ok'));
    expect((await p).testo).toBe('ok');
    pilota.scalda('non-registrata');
    expect(lanci).toHaveLength(1);
    pilota.chiudiTutti();
  });

  it('Un obiettivo per volta; una sessione senza pilota lo dice', async () => {
    const { pilota, lanci } = finto();
    const primo = pilota.esegui('s1', 'Goal: uno');
    expect((await pilota.esegui('s1', 'Goal: due')).errore).toMatch(/already working/);
    expect((await pilota.esegui('altra', 'Goal')).errore).toMatch(/not available/);
    expect(pilota.disponibile('s1')).toBe(true);
    expect(pilota.disponibile('altra')).toBe(false);
    lanci[0]!.ascolto.riga(risultato('ok'));
    await primo;
    pilota.chiudiTutti();
  });

  it('Fermato: chi aspettava lo sa subito, il processo si spegne e le sue righe tardive non contano', async () => {
    const { pilota, lanci } = finto();
    const primo = pilota.esegui('s1', 'Goal: uno');
    pilota.ferma('s1');
    expect(await primo).toEqual({ interrotto: 'fermato' });
    expect(lanci[0]!.chiuso).toBe(true);
    const secondo = pilota.esegui('s1', 'Goal: due');
    expect(lanci).toHaveLength(2);
    lanci[0]!.ascolto.riga(risultato('resoconto del processo spento'));
    lanci[0]!.ascolto.fine('exit code 1');
    lanci[1]!.ascolto.riga(risultato('fatto due'));
    expect(await secondo).toEqual({ testo: 'fatto due' });
    pilota.chiudiTutti();
  });

  it('Fermare senza un obiettivo in corso non spegne il processo', async () => {
    const { pilota, lanci } = finto();
    const p = pilota.esegui('s1', 'Goal');
    lanci[0]!.ascolto.riga(risultato('ok'));
    await p;
    pilota.ferma('s1');
    expect(lanci[0]!.chiuso).toBe(false);
    pilota.chiudiTutti();
  });

  it('Oltre il tempo concesso il compito finisce e il processo si spegne', async () => {
    const { pilota, lanci } = finto({ compitoMs: 30, ozioMs: 5000, contesto: 1000 });
    expect(await pilota.esegui('s1', 'Goal')).toEqual({ interrotto: 'tempo' });
    expect(lanci[0]!.chiuso).toBe(true);
    pilota.chiudiTutti();
  });

  it('Se il processo muore o Claude Code risponde con un errore, torna un errore con il motivo', async () => {
    const { pilota, lanci } = finto();
    const primo = pilota.esegui('s1', 'Goal');
    lanci[0]!.ascolto.fine('error: unknown option --tools');
    expect((await primo).errore).toBe('The browser pilot stopped unexpectedly: error: unknown option --tools');
    const secondo = pilota.esegui('s1', 'Goal');
    expect(lanci).toHaveLength(2);
    lanci[1]!.ascolto.riga(JSON.stringify({ type: 'result', subtype: 'success', is_error: true, result: 'Please run /login' }));
    expect((await secondo).errore).toBe('The browser pilot failed: Please run /login');
    pilota.chiudiTutti();
  });

  it('Con troppo contesto accumulato, l obiettivo seguente parte da un processo nuovo', async () => {
    const { pilota, lanci } = finto();
    const primo = pilota.esegui('s1', 'Goal: uno');
    lanci[0]!.ascolto.riga(risposta(5000));
    lanci[0]!.ascolto.riga(risultato('ok'));
    await primo;
    const secondo = pilota.esegui('s1', 'Goal: due');
    expect(lanci).toHaveLength(2);
    expect(lanci[0]!.chiuso).toBe(true);
    lanci[1]!.ascolto.riga(risultato('ok'));
    await secondo;
    pilota.chiudiTutti();
  });

  it('Dopo un po senza obiettivi il processo si spegne da solo; finita la sessione, il pilota non c è più', async () => {
    const { pilota, lanci } = finto({ compitoMs: 5000, ozioMs: 30, contesto: 1000 });
    const p = pilota.esegui('s1', 'Goal');
    lanci[0]!.ascolto.riga(risultato('ok'));
    await p;
    await new Promise((r) => setTimeout(r, 80));
    expect(lanci[0]!.chiuso).toBe(true);
    const altro = pilota.esegui('s1', 'Goal');
    expect(lanci).toHaveLength(2);
    pilota.dimentica('s1');
    expect(await altro).toEqual({ interrotto: 'fermato' });
    expect(lanci[1]!.chiuso).toBe(true);
    expect(pilota.disponibile('s1')).toBe(false);
  });
});
