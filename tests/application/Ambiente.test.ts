import { describe, expect, it } from 'vitest';
import { creaMediator } from '../../src/application/ApplicationRegistration';
import { ImpostaAmbienteCommand } from '../../src/application/Ambiente/Commands/ImpostaAmbiente/ImpostaAmbienteCommand';
import { AmbienteLivelloQuery } from '../../src/application/Ambiente/Queries/AmbienteLivello/AmbienteLivelloQuery';
import { AggiungiProgettoCommand } from '../../src/application/Progetti/Commands/AggiungiProgetto/AggiungiProgettoCommand';
import { AvviaSessioneCommand } from '../../src/application/Sessioni/Commands/AvviaSessione/AvviaSessioneCommand';
import { CreaSessioneCommand } from '../../src/application/Sessioni/Commands/CreaSessione/CreaSessioneCommand';
import { porteFinte } from './PorteFinte';

async function preparato() {
  const f = porteFinte({ cartelle: { 'C:\\p': false } });
  const m = creaMediator(f.porte);
  const p = await m.invia(new AggiungiProgettoCommand('C:\\p', 'P'));
  if (!p.ok) throw new Error('progetto');
  const s = await m.invia(new CreaSessioneCommand(p.value.id, 'a', 'claude'));
  const sh = await m.invia(new CreaSessioneCommand(p.value.id, 'b', 'shell'));
  if (!s.ok || !sh.ok) throw new Error('sessione');
  return { f, m, idP: p.value.id, id: s.value.id, idShell: sh.value.id };
}

describe('Opzioni di Claude su tre livelli', () => {
  it('All avvio Claude riceve AI Lab, poi il progetto, poi la sessione; una shell no', async () => {
    const { f, m, idP, id, idShell } = await preparato();
    expect((await m.invia(new ImpostaAmbienteCommand({ tipo: 'ailab' }, { CLAUDE_CODE_EFFORT_LEVEL: 'high', DISABLE_TELEMETRY: '1', MIA: 'x' }))).ok).toBe(true);
    expect((await m.invia(new ImpostaAmbienteCommand({ tipo: 'progetto', id: idP }, { CLAUDE_CODE_EFFORT_LEVEL: 'low' }))).ok).toBe(true);
    expect((await m.invia(new ImpostaAmbienteCommand({ tipo: 'sessione', id }, { DISABLE_TELEMETRY: null }))).ok).toBe(true);
    const v = await m.invia(new AmbienteLivelloQuery({ tipo: 'sessione', id }));
    expect(v.ok && v.value.ereditati).toEqual({ CLAUDE_CODE_EFFORT_LEVEL: { valore: 'low', da: 'progetto' }, DISABLE_TELEMETRY: { valore: '1', da: 'AI Lab' }, MIA: { valore: 'x', da: 'AI Lab' } });
    await m.invia(new AvviaSessioneCommand(id, 80, 24));
    await m.invia(new AvviaSessioneCommand(idShell, 80, 24));
    expect(f.avvii.find((a) => a.id === id)?.ambiente).toEqual({ CLAUDE_CODE_EFFORT_LEVEL: 'low', DISABLE_TELEMETRY: null, MIA: 'x' });
    expect(f.avvii.find((a) => a.id === idShell)?.ambiente).toBeUndefined();
  });
  it('Un valore non valido o una credenziale sono AMB_001 e non cambiano nulla', async () => {
    const { m, idP } = await preparato();
    const r1 = await m.invia(new ImpostaAmbienteCommand({ tipo: 'progetto', id: idP }, { ANTHROPIC_API_KEY: 'sk-x' }));
    const r2 = await m.invia(new ImpostaAmbienteCommand({ tipo: 'progetto', id: idP }, { CLAUDE_AUTOCOMPACT_PCT_OVERRIDE: '0' }));
    expect([r1, r2].map((r) => !r.ok && r.error.code)).toEqual(['AMB_001', 'AMB_001']);
    const v = await m.invia(new AmbienteLivelloQuery({ tipo: 'progetto', id: idP }));
    expect(v.ok && v.value.valori).toEqual({});
  });
  it('Livelli che non esistono: progetto o sessione non trovati', async () => {
    const { m } = await preparato();
    const r = await Promise.all([m.invia(new ImpostaAmbienteCommand({ tipo: 'progetto', id: 'no' }, {})), m.invia(new AmbienteLivelloQuery({ tipo: 'sessione', id: 'no' }))]);
    expect(r.map((x) => x.ok)).toEqual([false, false]);
  });
});
