import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { comandiCheAttivano, compatibile, leggiManifesto, partiAllAvvio } from '../../src/domain/Estensioni/Policies/Manifesto';

const base = {
  name: 'prova', publisher: 'esempio', version: '0.1.0', engines: { ailab: '^0.4.0' }, main: './extension.js',
  activationEvents: ['onStartupFinished'],
  contributes: { commands: [{ command: 'prova.saluta', title: 'Saluta', category: 'Prova' }] },
};
const motivo = (x: unknown) => { const r = leggiManifesto(x); if (r.ok) throw new Error('doveva fallire'); return r.motivo.codice; };

describe('Manifesto delle estensioni', () => {
  it('Legge un manifesto valido', () => {
    const r = leggiManifesto(base);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.manifesto).toMatchObject({ id: 'esempio.prova', nomeVisibile: 'prova', principale: './extension.js', motore: '^0.4.0' });
    expect(r.manifesto.comandi).toEqual([{ comando: 'prova.saluta', titolo: 'Saluta', categoria: 'Prova' }]);
    expect(partiAllAvvio(r.manifesto)).toBe(true);
  });

  it('Rifiuta i campi fuori dalle regole, con un motivo per ciascuno', () => {
    expect(motivo([])).toBe('nonOggetto');
    expect(motivo({ ...base, name: 'Prova' })).toBe('nome');
    expect(motivo({ ...base, publisher: '' })).toBe('editore');
    expect(motivo({ ...base, version: '1.0' })).toBe('versione');
    expect(motivo({ ...base, engines: { ailab: '*' } })).toBe('motore');
    expect(motivo({ ...base, engines: {} })).toBe('motore');
    expect(motivo({ ...base, main: '../fuori.js' })).toBe('principale');
    expect(motivo({ ...base, main: 'C:\\x.js' })).toBe('principale');
    expect(motivo({ ...base, main: 'extension.ts' })).toBe('principale');
    expect(motivo({ ...base, displayName: '' })).toBe('nomeVisibile');
    expect(motivo({ ...base, activationEvents: 'x' })).toBe('attivazione');
    expect(motivo({ ...base, activationEvents: ['onLanguage:js'] })).toBe('eventoSconosciuto');
    expect(motivo({ ...base, contributes: [] })).toBe('contributi');
    expect(motivo({ ...base, contributes: { commands: [{ command: 'altro.x', title: 'X' }] } })).toBe('comando');
    expect(motivo({ ...base, contributes: { commands: [{ command: 'prova.x', title: '' }] } })).toBe('titoloComando');
    expect(motivo({ ...base, contributes: { commands: [{ command: 'prova.x', title: 'X' }, { command: 'prova.x', title: 'Y' }] } })).toBe('comandoDoppio');
  });

  it('I comandi del manifesto e onCommand avviano l estensione', () => {
    const r = leggiManifesto({ ...base, activationEvents: ['onCommand:prova.nascosto'] });
    if (!r.ok) throw new Error('doveva andare');
    expect(partiAllAvvio(r.manifesto)).toBe(false);
    expect(comandiCheAttivano(r.manifesto)).toEqual(['prova.saluta', 'prova.nascosto']);
  });

  it('engines.ailab segue semver', () => {
    expect(compatibile('^0.4.0', '0.4.0')).toBe(true);
    expect(compatibile('^0.4.0', '0.4.7')).toBe(true);
    expect(compatibile('^0.4.0', '0.5.0')).toBe(false);
    expect(compatibile('^0.4.2', '0.4.1')).toBe(false);
    expect(compatibile('^1.2.0', '1.9.0')).toBe(true);
    expect(compatibile('^1.2.0', '2.0.0')).toBe(false);
    expect(compatibile('>=0.4.0', '3.0.0')).toBe(true);
    expect(compatibile('>=0.4.0', '0.3.9')).toBe(false);
    expect(compatibile('0.4.0', '0.4.1')).toBe(false);
    expect(compatibile('x', '0.4.0')).toBe(false);
  });

  it('Il manifesto del modello di partenza è valido e funziona con questa versione di AI Lab', () => {
    const r = leggiManifesto(JSON.parse(readFileSync(join(import.meta.dirname, '../../estensioni/modello/package.json'), 'utf8')));
    expect(r.ok && r.manifesto.id).toBe('me.my-extension');
    // A ogni versione minore il modello va portato avanti: chi lo copia deve poterlo caricare subito.
    const app = (JSON.parse(readFileSync(join(import.meta.dirname, '../../package.json'), 'utf8')) as { version: string }).version;
    expect(r.ok && compatibile(r.manifesto.motore, app)).toBe(true);
  });
});
