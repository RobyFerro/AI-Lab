import { describe, expect, it } from 'vitest';
import { Sessione } from '../../../src/domain/Sessioni/Aggregates/Sessione';
import { comandoAgente } from '../../../src/infrastructure/Sessioni/Agenti/ComandoAgente';
import { eventoDaHook, HOOK_ASCOLTATI, impostazioniHook } from '../../../src/infrastructure/Sessioni/Agenti/HookClaude';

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
  });
});
