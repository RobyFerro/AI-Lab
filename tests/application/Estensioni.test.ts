import { describe, expect, it } from 'vitest';
import { creaMediator } from '../../src/application/ApplicationRegistration';
import type { Result } from '../../src/application/Common/Results/Result';
import type { EstensioneVista } from '../../src/application/Estensioni/Estensioni';
import { CaricaEstensioneCommand } from '../../src/application/Estensioni/Commands/CaricaEstensione/CaricaEstensioneCommand';
import { ImpostaEstensioneCommand } from '../../src/application/Estensioni/Commands/ImpostaEstensione/ImpostaEstensioneCommand';
import { TogliEstensioneCommand } from '../../src/application/Estensioni/Commands/TogliEstensione/TogliEstensioneCommand';
import { RiavviaEstensioniCommand } from '../../src/application/Estensioni/Commands/RiavviaEstensioni/RiavviaEstensioniCommand';
import { ElencoEstensioniQuery } from '../../src/application/Estensioni/Queries/ElencoEstensioni/ElencoEstensioniQuery';
import { porteFinte } from './PorteFinte';

const manifesto = (nome: string, extra: Record<string, unknown> = {}) => ({
  name: nome, publisher: 'esempio', version: '1.0.0', engines: { ailab: '^0.4.0' }, main: 'extension.js',
  activationEvents: ['onStartupFinished'], contributes: { commands: [{ command: `${nome}.apri`, title: 'Apri' }] }, ...extra,
});

function prepara() {
  const f = porteFinte();
  const m = creaMediator(f.porte);
  const elenco = async () => { const r = await m.invia<Result<EstensioneVista[]>>(new ElencoEstensioniQuery()); if (!r.ok) throw new Error(r.error.message); return r.value; };
  return { ...f, m, elenco };
}

describe('Estensioni', () => {
  it('Un estensione installata parte solo dopo la conferma di fiducia', async () => {
    const x = prepara();
    x.est.installate['C:\\est\\a'] = manifesto('a');
    expect((await x.elenco())[0]).toMatchObject({ id: 'esempio.a', stato: 'da-confermare', fidata: false, accesa: true });
    await x.m.invia(new RiavviaEstensioniCommand());
    expect(x.avviiHost.at(-1)).toEqual([]);
    const r = await x.m.invia<Result<void>>(new ImpostaEstensioneCommand('esempio.a', true, true));
    expect(r.ok).toBe(true);
    expect(x.avviiHost.at(-1)).toEqual([{ id: 'esempio.a', versione: '1.0.0', cartella: 'C:\\est\\a', principale: 'C:\\est\\a\\extension.js', allAvvio: true, comandi: ['a.apri'] }]);
    x.statiHost.set('esempio.a', { stato: 'attiva', motivo: '' });
    expect((await x.elenco())[0]?.stato).toBe('attiva');
  });

  it('Spenta non parte; l errore del processo arriva nella vista', async () => {
    const x = prepara();
    x.est.installate['C:\\est\\a'] = manifesto('a');
    await x.m.invia(new ImpostaEstensioneCommand('esempio.a', false, true));
    expect(x.avviiHost.at(-1)).toEqual([]);
    expect((await x.elenco())[0]?.stato).toBe('spenta');
    await x.m.invia(new ImpostaEstensioneCommand('esempio.a', true));
    x.statiHost.set('esempio.a', { stato: 'errore', motivo: 'Error: boom' });
    expect((await x.elenco())[0]).toMatchObject({ stato: 'errore', erroreHost: 'Error: boom' });
  });

  it('Manifesti rotti, incompatibili o senza file principale restano fermi con il loro motivo', async () => {
    const x = prepara();
    x.est.installate['C:\\est\\rotto'] = '{ no';
    x.est.installate['C:\\est\\vecchia'] = manifesto('vecchia', { engines: { ailab: '^0.3.0' } });
    x.est.installate['C:\\est\\senza'] = manifesto('senza');
    x.est.installate['C:\\est\\strana'] = manifesto('strana', { main: '../x.js' });
    x.est.principaliMancanti.push('C:\\est\\senza\\extension.js');
    const codici = Object.fromEntries((await x.elenco()).map((e) => [e.cartella, [e.stato, e.problema?.code]]));
    expect(codici).toEqual({
      'C:\\est\\rotto': ['non-valida', 'EST_002'], 'C:\\est\\vecchia': ['non-valida', 'EST_004'],
      'C:\\est\\senza': ['non-valida', 'EST_005'], 'C:\\est\\strana': ['non-valida', 'EST_003'],
    });
  });

  it('Carica da cartella: controlla, ricorda la cartella, la mette prima di quella installata con lo stesso id', async () => {
    const x = prepara();
    x.est.installate['C:\\est\\a'] = manifesto('a');
    x.est.sviluppo['D:\\lavoro\\a'] = manifesto('a');
    x.est.sviluppo['D:\\lavoro\\vuota'] = undefined;
    const vuota = await x.m.invia<Result<EstensioneVista>>(new CaricaEstensioneCommand('D:\\lavoro\\vuota'));
    expect(vuota.ok ? '' : vuota.error.code).toBe('EST_001');
    const assente = await x.m.invia<Result<EstensioneVista>>(new CaricaEstensioneCommand('D:\\non-c-e'));
    expect(assente.ok ? '' : assente.error.code).toBe('EST_009');
    // L'id è già usato dalla installata: la cartella non si aggiunge.
    const doppia = await x.m.invia<Result<EstensioneVista>>(new CaricaEstensioneCommand('D:\\lavoro\\a'));
    expect(doppia.ok ? '' : doppia.error.code).toBe('EST_006');
    delete x.est.installate['C:\\est\\a'];
    const r = await x.m.invia<Result<EstensioneVista>>(new CaricaEstensioneCommand('D:\\lavoro\\a'));
    expect(r.ok && r.value).toMatchObject({ id: 'esempio.a', origine: 'sviluppo', stato: 'da-confermare' });
    expect(x.cartelleSviluppo).toEqual(['D:\\lavoro\\a']);
    // Rimessa l'installata, vale quella in sviluppo; l'altra resta ferma.
    x.est.installate['C:\\est\\a'] = manifesto('a');
    const e = await x.elenco();
    expect(e.map((v) => [v.cartella, v.stato, v.problema?.code])).toEqual([['D:\\lavoro\\a', 'da-confermare', undefined], ['C:\\est\\a', 'non-valida', 'EST_006']]);
  });

  it('Togli: solo le cartelle in sviluppo; dimentica le scelte se l id sparisce', async () => {
    const x = prepara();
    x.est.installate['C:\\est\\b'] = manifesto('b');
    x.est.sviluppo['D:\\lavoro\\a'] = manifesto('a');
    await x.m.invia(new CaricaEstensioneCommand('D:\\lavoro\\a'));
    await x.m.invia(new ImpostaEstensioneCommand('esempio.a', true, true));
    const installata = await x.m.invia<Result<void>>(new TogliEstensioneCommand('C:\\est\\b'));
    expect(installata.ok ? '' : installata.error.code).toBe('EST_008');
    const nessuna = await x.m.invia<Result<void>>(new TogliEstensioneCommand('Z:\\x'));
    expect(nessuna.ok ? '' : nessuna.error.code).toBe('EST_007');
    expect((await x.m.invia<Result<void>>(new TogliEstensioneCommand('D:\\lavoro\\a'))).ok).toBe(true);
    expect(x.cartelleSviluppo).toEqual([]);
    expect(x.scelte.has('esempio.a')).toBe(false);
    const sconosciuta = await x.m.invia<Result<void>>(new ImpostaEstensioneCommand('esempio.a', true));
    expect(sconosciuta.ok ? '' : sconosciuta.error.code).toBe('EST_007');
  });

  it('Con AI Lab partito senza estensioni lo dice la vista', async () => {
    const x = prepara();
    x.est.spento = true;
    x.est.installate['C:\\est\\a'] = manifesto('a');
    await x.m.invia(new ImpostaEstensioneCommand('esempio.a', true, true));
    expect((await x.elenco())[0]?.stato).toBe('senza-estensioni');
  });
});
