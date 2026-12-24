import { describe, expect, it } from 'vitest';
import { creaMediator } from '../../src/application/ApplicationRegistration';
import { appError } from '../../src/application/Common/Errors/AppError';
import { AggiungiProgettoCommand } from '../../src/application/Progetti/Commands/AggiungiProgetto/AggiungiProgettoCommand';
import { AvviaSessioneCommand } from '../../src/application/Sessioni/Commands/AvviaSessione/AvviaSessioneCommand';
import { CreaSessioneCommand } from '../../src/application/Sessioni/Commands/CreaSessione/CreaSessioneCommand';
import { RegistraEventoAgenteCommand } from '../../src/application/Sessioni/Commands/RegistraEventoAgente/RegistraEventoAgenteCommand';
import { RiapriSessioniCommand } from '../../src/application/Sessioni/Commands/RiapriSessioni/RiapriSessioniCommand';
import { TogliSessioneCommand } from '../../src/application/Sessioni/Commands/TogliSessione/TogliSessioneCommand';
import { TogliProgettoCommand } from '../../src/application/Progetti/Commands/TogliProgetto/TogliProgettoCommand';
import { porteFinte } from './PorteFinte';
import { ConversazioniEsterneQuery } from '../../src/application/Sessioni/Queries/ConversazioniEsterne/ConversazioniEsterneQuery';
import { RiprendiConversazioneCommand } from '../../src/application/Sessioni/Commands/RiprendiConversazione/RiprendiConversazioneCommand';
import { AllineaSessioneCommand } from '../../src/application/Sessioni/Commands/AllineaSessione/AllineaSessioneCommand';
import { RinominaSessioneCommand } from '../../src/application/Sessioni/Commands/RinominaSessione/RinominaSessioneCommand';
import { ArchiviaSessioneCommand } from '../../src/application/Sessioni/Commands/ArchiviaSessione/ArchiviaSessioneCommand';
import { FissaSessioneCommand } from '../../src/application/Sessioni/Commands/FissaSessione/FissaSessioneCommand';
import { NascondiConversazioneCommand } from '../../src/application/Sessioni/Commands/NascondiConversazione/NascondiConversazioneCommand';

async function preparato(opzioni: Parameters<typeof porteFinte>[0] = {}) {
  const f = porteFinte({ cartelle: { 'C:\\p': true }, ...opzioni });
  const m = creaMediator(f.porte);
  const p = await m.invia(new AggiungiProgettoCommand('C:\\p', 'P'));
  if (!p.ok) throw new Error('progetto');
  return { f, m, idProgetto: p.value.id };
}

describe('Chat a margine di una sessione eliminata', () => {
  it('Se ne vanno con la sessione', async () => {
    const { f, m, idProgetto } = await preparato();
    const s = await m.invia(new CreaSessioneCommand(idProgetto, 'uno', 'claude'));
    if (!s.ok) throw new Error(s.error.message);
    await m.invia(new TogliSessioneCommand(s.value.id));
    expect(f.margineDimenticate).toEqual([s.value.id]);
  });
  it('Se ne vanno con il progetto, che porta via le sue sessioni; quelle degli altri restano', async () => {
    const { f, m, idProgetto } = await preparato({ cartelle: { 'C:\\p': true, 'C:\\q': true } });
    const q = await m.invia(new AggiungiProgettoCommand('C:\\q', 'Q'));
    const a = await m.invia(new CreaSessioneCommand(idProgetto, 'uno', 'claude')), b = await m.invia(new CreaSessioneCommand(idProgetto, 'due', 'claude'));
    if (!q.ok || !a.ok || !b.ok) throw new Error('preparazione');
    await m.invia(new CreaSessioneCommand(q.value.id, 'altra', 'claude'));
    await m.invia(new TogliProgettoCommand(idProgetto));
    expect(f.margineDimenticate).toEqual([a.value.id, b.value.id]);
  });
});

describe('Conversazioni avviate fuori da AI Lab', () => {
  it('Si vedono quelle del progetto non ancora in AI Lab; riprenderne una crea una sessione da riprendere con lo stesso id', async () => {
    const { f, m, idProgetto } = await preparato();
    f.conversazioni.push({ id: 'conv-1', cartella: 'C:\\p', titolo: 'Sistema il carrello', inizio: null, ultimo: '2026-12-15T09:00:00Z' }, { id: 'conv-2', cartella: 'C:\\altrove', titolo: 'x', inizio: null, ultimo: null });
    const e = await m.invia(new ConversazioniEsterneQuery(idProgetto));
    expect(e.ok && e.value.map((c) => c.id)).toEqual(['conv-1']);
    const r = await m.invia(new RiprendiConversazioneCommand(idProgetto, 'conv-1', 'Sistema il carrello'));
    if (!r.ok) throw new Error(r.error.message);
    const s = f.porte.repositorySessioni.trova(r.value.id)!;
    expect([s.istantanea.idConversazione, s.stato, s.riprendibile, s.istantanea.agente]).toEqual(['conv-1', 'da-riprendere', true, 'claude']);
    const dopo = await m.invia(new ConversazioniEsterneQuery(idProgetto));
    expect(dopo.ok && dopo.value).toEqual([]);
    const ancora = await m.invia(new RiprendiConversazioneCommand(idProgetto, 'conv-1', 'di nuovo'));
    expect(!ancora.ok && ancora.error.code).toBe('SES_010');
    const fuori = await m.invia(new RiprendiConversazioneCommand(idProgetto, 'conv-2', 'fuori'));
    expect(!fuori.ok && fuori.error.code).toBe('SES_011');
  });
  it('Eliminare una conversazione la nasconde; eliminare la sessione che la riprende non la fa ricomparire', async () => {
    const { f, m, idProgetto } = await preparato();
    f.conversazioni.push({ id: 'conv-a', cartella: 'C:\\p', titolo: 'a', inizio: '2026-12-10T08:00:00Z', ultimo: '2026-12-15T09:00:00Z' }, { id: 'conv-b', cartella: 'C:\\p', titolo: 'b', inizio: null, ultimo: null });
    const n = await m.invia(new NascondiConversazioneCommand(idProgetto, 'conv-b'));
    expect(n.ok).toBe(true);
    const r = await m.invia(new RiprendiConversazioneCommand(idProgetto, 'conv-a', 'a'));
    if (!r.ok) throw new Error(r.error.message);
    expect([r.value.creataIl, r.value.statoDal]).toEqual(['2026-12-10T08:00:00Z', '2026-12-15T09:00:00Z']);
    const tolta = await m.invia(new TogliSessioneCommand(r.value.id));
    expect(tolta.ok).toBe(true);
    const e = await m.invia(new ConversazioniEsterneQuery(idProgetto));
    expect(e.ok && e.value).toEqual([]);
    const mai = await m.invia(new NascondiConversazioneCommand(idProgetto, 'nessuna'));
    expect(!mai.ok && mai.error.code).toBe('SES_011');
  });
});

describe('Sessioni', () => {
  it('Una sessione nasce nel suo progetto, mai avviata, nella cartella del progetto', async () => {
    const { m, idProgetto } = await preparato();
    const r = await m.invia(new CreaSessioneCommand(idProgetto, 'area Ordini', 'claude'));
    expect(r.ok && r.value).toMatchObject({ stato: 'mai-avviata', cartella: 'C:\\p', idProgetto });
  });
  it('Un agente sconosciuto è SES_002, un progetto inesistente PRG_004', async () => {
    const { m, idProgetto } = await preparato();
    const a = await m.invia(new CreaSessioneCommand(idProgetto, 'x', 'gemini'));
    const b = await m.invia(new CreaSessioneCommand('nessuno', 'x', 'claude'));
    expect([!a.ok && a.error.code, !b.ok && b.error.code]).toEqual(['SES_002', 'PRG_004']);
  });
  it('Avviare una sessione Claude Code la porta in attesa di un prompt e avvisa l interfaccia', async () => {
    const { f, m, idProgetto } = await preparato();
    const s = await m.invia(new CreaSessioneCommand(idProgetto, 'x', 'claude'));
    if (!s.ok) throw new Error();
    const r = await m.invia(new AvviaSessioneCommand(s.value.id, 120, 30));
    expect(r.ok && r.value.stato).toBe('turno-concluso');
    expect(f.avvii).toEqual([{ id: s.value.id, riprendi: false }]);
    expect(f.avvisi.at(-1)?.stato).toBe('turno-concluso');
  });
  it('Se il programma non parte, l errore dell avviatore arriva intatto', async () => {
    const { m, idProgetto } = await preparato({ avvio: appError('SES_004', 'k', 'no', 'Unavailable') });
    const s = await m.invia(new CreaSessioneCommand(idProgetto, 'x', 'codex'));
    if (!s.ok) throw new Error();
    const r = await m.invia(new AvviaSessioneCommand(s.value.id, 80, 24));
    expect(!r.ok && r.error.code).toBe('SES_004');
  });
  it('Una conversazione che l agente non conserva più è SES_007; da capo riparte con un id nuovo, senza riprendere', async () => {
    const { f, m, idProgetto } = await preparato();
    const s = await m.invia(new CreaSessioneCommand(idProgetto, 'x', 'claude'));
    if (!s.ok) throw new Error();
    await m.invia(new AvviaSessioneCommand(s.value.id, 80, 24));
    f.porte.avviatoreAgenti.interrompi(s.value.id);
    (f.porte.lettoreConsumi as { esisteConversazione: unknown }).esisteConversazione = async () => false;
    const prima = f.sessioni.get(s.value.id)!.istantanea.idConversazione;
    const r = await m.invia(new AvviaSessioneCommand(s.value.id, 80, 24));
    expect(!r.ok && r.error.code).toBe('SES_007');
    const d = await m.invia(new AvviaSessioneCommand(s.value.id, 80, 24, true));
    expect(d.ok && d.value.idConversazione).not.toBe(prima);
    expect(f.avvii.at(-1)).toEqual({ id: s.value.id, riprendi: false });
  });
  it('Un percorso scelto e poi cancellato dal disco torna al PATH, all avvio come nel rilevamento', async () => {
    const { f, m, idProgetto } = await preparato();
    f.porte.repositoryPreferenze.imposta('percorso.claude', 'C:\\sparito\\claude.exe');
    const s = await m.invia(new CreaSessioneCommand(idProgetto, 'x', 'claude'));
    if (!s.ok) throw new Error();
    await m.invia(new AvviaSessioneCommand(s.value.id, 80, 24));
    expect(f.avvii.at(-1)?.programma).toBeUndefined();
  });
  it('All avvio passa il programma scelto nelle preferenze e rispetta le notifiche spente', async () => {
    const { f, m, idProgetto } = await preparato({ file: ['C:\\altrove\\claude.exe'] });
    f.porte.repositoryPreferenze.imposta('percorso.claude', 'C:\\altrove\\claude.exe');
    f.porte.repositoryPreferenze.imposta('notifiche', 'no');
    const s = await m.invia(new CreaSessioneCommand(idProgetto, 'x', 'claude'));
    if (!s.ok) throw new Error();
    await m.invia(new AvviaSessioneCommand(s.value.id, 80, 24));
    expect(f.avvii.at(-1)?.programma).toBe('C:\\altrove\\claude.exe');
    expect(f.notifiche.at(-1)).toBe(false);
  });
  it('Una sessione si rinomina anche mentre è aperta; il nome vuoto è rifiutato (SES_001); la conversazione non cambia', async () => {
    const { f, m, idProgetto } = await preparato();
    const s = await m.invia(new CreaSessioneCommand(idProgetto, 'vecchio', 'claude'));
    if (!s.ok) throw new Error();
    await m.invia(new AvviaSessioneCommand(s.value.id, 80, 24));
    const r = await m.invia(new RinominaSessioneCommand(s.value.id, '  Nuovo nome  '));
    expect(r.ok && r.value.nome).toBe('Nuovo nome');
    expect(r.ok && r.value.idConversazione).toBe(s.value.idConversazione);
    expect(f.sessioni.get(s.value.id)?.istantanea.nome).toBe('Nuovo nome');
    const vuoto = await m.invia(new RinominaSessioneCommand(s.value.id, '   '));
    expect(!vuoto.ok && vuoto.error.code).toBe('SES_001');
    const manca = await m.invia(new RinominaSessioneCommand('nessuna', 'x'));
    expect(!manca.ok && manca.error.code).toBe('SES_003');
  });
  it('La sessione segue ciò che cambia in chat: la conversazione dopo /clear e il modello scelto, per il prossimo avvio', async () => {
    const { f, m, idProgetto } = await preparato();
    const s = await m.invia(new CreaSessioneCommand(idProgetto, 'una', 'claude'));
    const altra = await m.invia(new CreaSessioneCommand(idProgetto, 'altra', 'claude'));
    if (!s.ok || !altra.ok) throw new Error();
    await m.invia(new AvviaSessioneCommand(s.value.id, 80, 24));
    const notifiche = f.notifiche.length;
    expect((await m.invia(new AllineaSessioneCommand(s.value.id, { idConversazione: 'conv-nuova' }))).ok).toBe(true);
    expect(f.sessioni.get(s.value.id)?.istantanea).toMatchObject({ idConversazione: 'conv-nuova', giaAvviata: true });
    expect(f.notifiche.length).toBe(notifiche + 1);
    await m.invia(new AllineaSessioneCommand(s.value.id, { modello: ' sonnet ' }));
    expect(f.sessioni.get(s.value.id)?.istantanea.modello).toBe('sonnet');
    // Ciò che non è nella forma giusta, o che è già di un'altra sessione, non si prende; e senza cambi non si avvisa nessuno.
    const avvisi = f.notifiche.length;
    await m.invia(new AllineaSessioneCommand(s.value.id, { idConversazione: '../altrove', modello: 'con spazi' }));
    await m.invia(new AllineaSessioneCommand(s.value.id, { idConversazione: altra.value.idConversazione }));
    await m.invia(new AllineaSessioneCommand(s.value.id, { idConversazione: 'conv-nuova', modello: 'sonnet' }));
    expect(f.sessioni.get(s.value.id)?.istantanea).toMatchObject({ idConversazione: 'conv-nuova', modello: 'sonnet' });
    expect(f.notifiche.length).toBe(avvisi);
    const manca = await m.invia(new AllineaSessioneCommand('nessuna', { modello: 'opus' }));
    expect(!manca.ok && manca.error.code).toBe('SES_003');
  });
  it('Una shell non ha conversazione né modello da seguire', async () => {
    const { f, m, idProgetto } = await preparato();
    const s = await m.invia(new CreaSessioneCommand(idProgetto, 'sh', 'shell'));
    if (!s.ok) throw new Error();
    const prima = f.sessioni.get(s.value.id)?.istantanea;
    expect((await m.invia(new AllineaSessioneCommand(s.value.id, { idConversazione: 'c9', modello: 'opus' }))).ok).toBe(true);
    expect(f.sessioni.get(s.value.id)?.istantanea).toBe(prima);
  });
  it('Una sessione si fissa e si toglie dalle fissate', async () => {
    const { f, m, idProgetto } = await preparato();
    const s = await m.invia(new CreaSessioneCommand(idProgetto, 'x', 'shell'));
    if (!s.ok) throw new Error();
    expect(s.value.fissata).toBe(false);
    const r = await m.invia(new FissaSessioneCommand(s.value.id, true));
    expect(r.ok && r.value.fissata).toBe(true);
    expect(f.sessioni.get(s.value.id)?.istantanea.fissata).toBe(true);
    const via = await m.invia(new FissaSessioneCommand(s.value.id, false));
    expect(via.ok && via.value.fissata).toBe(false);
  });
  it('Archiviare non cancella nulla e toglie dalle fissate; fissare toglie dall archivio', async () => {
    const { f, m, idProgetto } = await preparato();
    const s = await m.invia(new CreaSessioneCommand(idProgetto, 'x', 'shell'));
    if (!s.ok) throw new Error();
    await m.invia(new FissaSessioneCommand(s.value.id, true));
    const a = await m.invia(new ArchiviaSessioneCommand(s.value.id, true));
    expect(a.ok && [a.value.archiviata, a.value.fissata]).toEqual([true, false]);
    expect(f.sessioni.has(s.value.id)).toBe(true);
    const fis = await m.invia(new FissaSessioneCommand(s.value.id, true));
    expect(fis.ok && [fis.value.archiviata, fis.value.fissata]).toEqual([false, true]);
    const no = await m.invia(new ArchiviaSessioneCommand('nessuna', true));
    expect(!no.ok && no.error.code).toBe('SES_003');
  });
  it('Una sessione aperta non si toglie (SES_009); ferma, sparisce dall elenco', async () => {
    const { f, m, idProgetto } = await preparato();
    const s = await m.invia(new CreaSessioneCommand(idProgetto, 'x', 'claude'));
    if (!s.ok) throw new Error();
    await m.invia(new AvviaSessioneCommand(s.value.id, 80, 24));
    const no = await m.invia(new TogliSessioneCommand(s.value.id));
    expect(!no.ok && no.error.code).toBe('SES_009');
    f.porte.avviatoreAgenti.interrompi(s.value.id);
    expect((await m.invia(new TogliSessioneCommand(s.value.id))).ok).toBe(true);
    expect(f.sessioni.has(s.value.id)).toBe(false);
  });
  it('Un evento dell agente cambia lo stato e avvisa solo se cambia davvero', async () => {
    const { f, m, idProgetto } = await preparato();
    const s = await m.invia(new CreaSessioneCommand(idProgetto, 'x', 'claude'));
    if (!s.ok) throw new Error();
    await m.invia(new AvviaSessioneCommand(s.value.id, 80, 24));
    const prima = f.avvisi.length;
    await m.invia(new RegistraEventoAgenteCommand(s.value.id, { tipo: 'prompt' }));
    await m.invia(new RegistraEventoAgenteCommand(s.value.id, { tipo: 'strumento' }));
    expect(f.avvisi.length - prima).toBe(1);
    expect(f.sessioni.get(s.value.id)?.stato).toBe('al-lavoro');
  });
  it('Dopo un riavvio di AI Lab la sessione si riprende con la stessa conversazione', async () => {
    const { f, m, idProgetto } = await preparato();
    const s = await m.invia(new CreaSessioneCommand(idProgetto, 'x', 'claude'));
    if (!s.ok) throw new Error();
    await m.invia(new AvviaSessioneCommand(s.value.id, 80, 24));
    f.vivi.clear();
    const riaperte = await m.invia(new RiapriSessioniCommand());
    expect(riaperte.ok && riaperte.value).toBe(1);
    expect(f.sessioni.get(s.value.id)?.stato).toBe('da-riprendere');
    await m.invia(new AvviaSessioneCommand(s.value.id, 80, 24));
    expect(f.avvii.at(-1)).toEqual({ id: s.value.id, riprendi: true });
  });
});
