import { describe, expect, it } from 'vitest';
import { Sessione } from '../../../src/domain/Sessioni/Aggregates/Sessione';
import { comandoAgente } from '../../../src/infrastructure/Sessioni/Agenti/ComandoAgente';
import { eventoDaHook, fuoriDalProxy, HOOK_ASCOLTATI, impostazioniHook } from '../../../src/infrastructure/Sessioni/Agenti/HookClaude';
import { accettaHookHttp, leggiVersione } from '../../../src/infrastructure/Sessioni/Agenti/VersioneClaude';

const sessione = (giaAvviata: boolean) =>
  Sessione.ricostruisci({ id: 's1', idProgetto: 'p', nome: 'n', agente: 'claude', cartella: 'C:\\p', idConversazione: 'conv-1', modello: '', argomenti: '', giaAvviata, stato: 'mai-avviata', statoDal: '', motivo: undefined, creataIl: '' });

describe('Adattatore di Claude Code', () => {
  it('La prima volta fissa l id della conversazione, poi la riprende', () => {
    expect(comandoAgente(sessione(false), { riprendi: false, fileImpostazioniClaude: 'f.json' }).argomenti).toEqual(['--session-id', 'conv-1', '--settings', 'f.json']);
    expect(comandoAgente(sessione(true), { riprendi: true, fileImpostazioniClaude: 'f.json' }).argomenti).toEqual(['--resume', 'conv-1', '--settings', 'f.json']);
  });
  it('Modello e argomenti scelti arrivano alla riga di comando', () => {
    const s = Sessione.ricostruisci({ ...sessione(false).istantanea, modello: 'opus', argomenti: '--add-dir "C:\\a b"' });
    expect(comandoAgente(s, { riprendi: false, fileImpostazioniClaude: 'f.json' }).argomenti).toEqual(['--session-id', 'conv-1', '--settings', 'f.json', '--model', 'opus', '--add-dir', 'C:\\a b']);
  });
  it('Ogni hook ascoltato ha la sua traduzione; gli altri si ignorano', () => {
    for (const h of HOOK_ASCOLTATI) expect(eventoDaHook(h)).toBeDefined();
    expect(eventoDaHook('SessionEnd')).toBeUndefined();
  });
  it('La notifica porta con sé il motivo dell attesa', () => {
    expect(eventoDaHook('Notification', 'Claude chiede il permesso')).toEqual({ tipo: 'attesa', motivo: 'Claude chiede il permesso' });
  });
  it('Le impostazioni chiamano lo script con barre normali e il nome dell hook', () => {
    const j = JSON.parse(impostazioniHook('C:\\node\\node.exe', 'C:\\tmp\\ade-hook.cjs'));
    expect(j.hooks.Stop[0].hooks[0].command).toBe('"C:/node/node.exe" "C:/tmp/ade-hook.cjs" Stop');
    for (const h of HOOK_ASCOLTATI) expect(j.hooks[h][0].hooks[0].type).toBe('command');
  });
  it('Con un indirizzo gli hook passano da una chiamata locale; SessionStart resta lo script', () => {
    const j = JSON.parse(impostazioniHook('C:\\node\\node.exe', 'C:\\tmp\\ade-hook.cjs', {}, [], 'http://127.0.0.1:5000/h/s1/tok'));
    for (const h of ['UserPromptSubmit', 'PreToolUse', 'PostToolUse', 'Notification', 'Stop']) {
      expect(j.hooks[h]).toEqual([{ hooks: [{ type: 'http', url: 'http://127.0.0.1:5000/h/s1/tok/' + h, timeout: 5 }] }]);
    }
    expect(j.hooks.SessionStart[0].hooks[0]).toEqual({ type: 'command', command: '"C:/node/node.exe" "C:/tmp/ade-hook.cjs" SessionStart' });
  });
  it('Gli hook HTTP solo dalla versione di Claude Code con cui sono provati', () => {
    expect(accettaHookHttp(leggiVersione('2.1.352 (Claude Code)'))).toBe(true);
    expect(accettaHookHttp(leggiVersione('2.2.0'))).toBe(true);
    expect(accettaHookHttp(leggiVersione('2.1.351'))).toBe(false);
    expect(accettaHookHttp(null)).toBe(false);
  });
  it('Con un proxy nell ambiente l indirizzo locale ne resta fuori; senza proxy l ambiente non cambia', () => {
    expect(fuoriDalProxy({ PATH: 'x' })).toEqual({ PATH: 'x' });
    expect(fuoriDalProxy({ HTTPS_PROXY: 'http://p:8080' })).toEqual({ HTTPS_PROXY: 'http://p:8080', NO_PROXY: '127.0.0.1,localhost' });
    expect(fuoriDalProxy({ http_proxy: 'http://p:8080', no_proxy: 'intranet.local' })).toEqual({ http_proxy: 'http://p:8080', no_proxy: 'intranet.local,127.0.0.1,localhost' });
    expect(fuoriDalProxy({ HTTP_PROXY: 'http://p:8080', NO_PROXY: 'a, 127.0.0.1' })).toEqual({ HTTP_PROXY: 'http://p:8080', NO_PROXY: 'a, 127.0.0.1' });
  });
});
