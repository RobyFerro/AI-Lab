import { describe, expect, it } from 'vitest';
import { creaMediator } from '../../src/application/ApplicationRegistration';
import { ImpostaPreferenzaCommand } from '../../src/application/Preferenze/Commands/ImpostaPreferenza/ImpostaPreferenzaCommand';
import { PreferenzeQuery } from '../../src/application/Preferenze/Queries/Preferenze/PreferenzeQuery';
import { AgentiInstallatiQuery } from '../../src/application/Sessioni/Queries/AgentiInstallati/AgentiInstallatiQuery';
import { porteFinte } from './PorteFinte';

describe('Preferenze di AI Lab', () => {
  it('Rifiuta chiavi sconosciute, valori non validi e programmi che non esistono', async () => {
    const f = porteFinte();
    const m = creaMediator(f.porte);
    const r = await Promise.all([
      m.invia(new ImpostaPreferenzaCommand('tema', 'chiaro')),
      m.invia(new ImpostaPreferenzaCommand('terminale.dimensione', '40')),
      m.invia(new ImpostaPreferenzaCommand('percorso.codex', 'C:\\nessuno\\codex.exe')),
    ]);
    expect(r.map((x) => !x.ok && x.error.code)).toEqual(['PRF_001', 'PRF_002', 'PRF_003']);
  });
  it('Un percorso scelto vale per il rilevamento; vuoto torna al PATH', async () => {
    const f = porteFinte({ file: ['C:\\strumenti\\codex.cmd'] });
    const m = creaMediator(f.porte);
    expect((await m.invia(new ImpostaPreferenzaCommand('percorso.codex', 'C:\\strumenti\\codex.cmd'))).ok).toBe(true);
    const a = await m.invia(new AgentiInstallatiQuery());
    expect(a.ok && a.value.codex).toBe('C:\\strumenti\\codex.cmd');
    const v = await m.invia(new ImpostaPreferenzaCommand('percorso.codex', ''));
    expect(v.ok && v.value.percorsi.codex).toBe('');
    const b = await m.invia(new AgentiInstallatiQuery());
    expect(b.ok && b.value.codex).toBe(null);
    const q = await m.invia(new PreferenzeQuery());
    expect(q.ok && q.value.notifiche).toBe(true);
  });
});
