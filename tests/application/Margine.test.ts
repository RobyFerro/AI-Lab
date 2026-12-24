import { describe, expect, it } from 'vitest';
import { GestoreMargine } from '../../src/application/Sessioni/Margine/GestoreMargine';
import type { ChatAMargine } from '../../src/application/Sessioni/IMargine';
import type { DomandaMargineChat, EsitoMargineChat } from '../../src/application/Sessioni/IChat';

/** Un Claude Code finto che risponde solo quando glielo si dice, e un archivio in memoria. */
function margineFinto(salvate: Record<string, ChatAMargine[]> = {}) {
  const richieste: { idSessione: string; domanda: string; storia: readonly DomandaMargineChat[]; rispondi: (e: EsitoMargineChat) => void; cadi: () => void }[] = [];
  const disco = new Map<string, readonly ChatAMargine[]>(Object.entries(salvate));
  const cambi: { idSessione: string; idChat: string; chat: ChatAMargine | null }[] = [];
  const registro: string[] = [];
  const opzioni = { discoRotto: false, letturaRotta: false };
  let n = 0, minuto = 0;
  const m = new GestoreMargine({
    chat: { aMargine: (idSessione, domanda, storia) => new Promise((ok, no) => { richieste.push({ idSessione, domanda, storia, rispondi: ok, cadi: () => no(new Error('caduta')) }); }) },
    archivio: {
      leggi: (id) => { if (opzioni.letturaRotta) throw new Error('file occupato'); return [...(disco.get(id) ?? [])]; },
      scrivi: (id, chat) => { if (opzioni.discoRotto) throw new Error('disco pieno'); disco.set(id, chat); },
      togli: (id) => { if (opzioni.discoRotto) throw new Error('file occupato'); disco.delete(id); },
    },
    generatoreId: { nuovo: () => `i${++n}` },
    orologio: { adesso: () => `2026-12-24T10:${String(minuto++).padStart(2, '0')}:00.000Z` },
    log: { info: (t) => { registro.push(t); } },
  });
  m.suCambio((idSessione, idChat, chat) => cambi.push({ idSessione, idChat, chat }));
  const fatto = (risposta: string, sintetica = false): EsitoMargineChat => ({ esito: 'fatto', risposta, sintetica, motivo: '' });
  /** Risponde alla richiesta i-esima e lascia proseguire la fila. */
  const rispondi = async (i: number, e: EsitoMargineChat | string) => { richieste[i]!.rispondi(typeof e === 'string' ? fatto(e) : e); await new Promise((r) => setTimeout(r)); };
  const chat = (id: string, sessione = 's1') => m.elenco(sessione).find((c) => c.id === id);
  return { m, richieste, disco, cambi, registro, opzioni, rispondi, fatto, chat };
}

describe('Chat a margine', () => {
  it('Una domanda senza chat ne apre una nuova, col titolo preso dalla domanda', async () => {
    const f = margineFinto();
    const a = f.m.chiedi('s1', null, '  Perché SQLite e non JSON?  ')!;
    const b = f.m.chiedi('s1', null, 'Nomi dei moduli?')!;
    expect(a).not.toBe(b);
    expect(f.m.elenco('s1').map((c) => c.titolo)).toEqual(['Perché SQLite e non JSON?', 'Nomi dei moduli?']);
    expect(f.richieste).toHaveLength(1);
    expect(f.richieste[0]).toMatchObject({ idSessione: 's1', domanda: 'Perché SQLite e non JSON?', storia: [] });
    await f.rispondi(0, 'Per le letture.');
    expect(f.chat(a)!.domande[0]).toMatchObject({ stato: 'fatto', risposta: 'Per le letture.' });
  });

  it('Il titolo c’è anche quando la domanda non ha parole o comincia con la barra', () => {
    const f = margineFinto();
    expect(f.chat(f.m.chiedi('s1', null, '???')!)!.titolo).toBe('???');
    expect(f.chat(f.m.chiedi('s1', null, '/compact cosa fa?')!)!.titolo).toBe('/compact cosa fa?');
  });

  it('Ogni chat porta con sé solo le proprie domande', async () => {
    const f = margineFinto();
    const a = f.m.chiedi('s1', null, 'A1')!, b = f.m.chiedi('s1', null, 'B1')!;
    await f.rispondi(0, 'a1');
    await f.rispondi(1, 'b1');
    f.m.chiedi('s1', a, 'A2');
    expect(f.richieste[2]).toMatchObject({ domanda: 'A2', storia: [{ domanda: 'A1', risposta: 'a1' }] });
    await f.rispondi(2, 'a2');
    f.m.chiedi('s1', b, 'B2');
    expect(f.richieste[3]!.storia).toEqual([{ domanda: 'B1', risposta: 'b1' }]);
  });

  it('Nella storia: solo le risposte del modello, le ultime dieci, accorciate', async () => {
    const f = margineFinto();
    const a = f.m.chiedi('s1', null, 'D0')!;
    await f.rispondi(0, f.fatto('nessuna risposta', true));
    f.m.chiedi('s1', a, 'D1');
    await f.rispondi(1, { esito: 'tempo', risposta: '', sintetica: false, motivo: '' });
    for (let i = 2; i < 14; i++) { f.m.chiedi('s1', a, 'D' + i); await f.rispondi(i, 'x'.repeat(9000)); }
    f.m.chiedi('s1', a, 'ultima');
    const storia = f.richieste[14]!.storia;
    expect(storia.map((s) => s.domanda)).toEqual(['D4', 'D5', 'D6', 'D7', 'D8', 'D9', 'D10', 'D11', 'D12', 'D13']);
    expect(storia[0]!.risposta).toHaveLength(8000);
  });

  it('Una domanda alla volta per sessione, in ordine; le sessioni non si aspettano fra loro', async () => {
    const f = margineFinto();
    const a = f.m.chiedi('s1', null, 'A1')!, b = f.m.chiedi('s1', null, 'B1')!;
    f.m.chiedi('s1', a, 'A2');
    f.m.chiedi('s2', null, 'C1');
    expect(f.richieste.map((r) => r.domanda)).toEqual(['A1', 'C1']);
    expect(f.chat(a)!.domande.map((d) => d.stato)).toEqual(['attesa', 'in-fila']);
    expect(f.chat(b)!.domande[0]!.stato).toBe('in-fila');
    await f.rispondi(0, 'a1');
    expect(f.richieste.map((r) => r.domanda)).toEqual(['A1', 'C1', 'B1']);
    await f.rispondi(2, 'b1');
    expect(f.richieste[3]).toMatchObject({ domanda: 'A2', storia: [{ domanda: 'A1', risposta: 'a1' }] });
  });

  it('Una domanda vuota o per una chat che non c’è più non parte', () => {
    const f = margineFinto();
    expect(f.m.chiedi('s1', null, '   ')).toBeNull();
    expect(f.m.chiedi('s1', 'sparita', 'Ciao?')).toBeNull();
    expect(f.richieste).toEqual([]);
    expect(f.m.elenco('s1')).toEqual([]);
  });

  it('Una domanda fallita dice perché e si riprova; anche se la richiesta cade, la fila prosegue', async () => {
    const f = margineFinto();
    const a = f.m.chiedi('s1', null, 'A1')!;
    f.m.chiedi('s1', a, 'A2');
    await f.rispondi(0, { esito: 'errore', risposta: '', sintetica: false, motivo: 'rete assente' });
    expect(f.chat(a)!.domande[0]).toMatchObject({ stato: 'errore', esito: 'errore', motivo: 'rete assente' });
    f.richieste[1]!.cadi();
    await new Promise((r) => setTimeout(r));
    expect(f.chat(a)!.domande[1]).toMatchObject({ stato: 'errore', esito: 'errore' });
    f.m.riprova('s1', a, f.chat(a)!.domande[0]!.id);
    expect(f.chat(a)!.domande[0]).toMatchObject({ stato: 'attesa', esito: '', motivo: '' });
    await f.rispondi(2, 'ecco');
    expect(f.chat(a)!.domande[0]).toMatchObject({ stato: 'fatto', risposta: 'ecco' });
    // Una risposta arrivata non si richiede.
    f.m.riprova('s1', a, f.chat(a)!.domande[0]!.id);
    expect(f.richieste).toHaveLength(3);
  });

  it('Anche quando ha risposto Claude Code al posto del modello si riprova', async () => {
    const f = margineFinto();
    const a = f.m.chiedi('s1', null, 'A1')!;
    await f.rispondi(0, f.fatto('(No answer available)', true));
    f.m.riprova('s1', a, f.chat(a)!.domande[0]!.id);
    await f.rispondi(1, 'ecco');
    expect(f.chat(a)!.domande).toMatchObject([{ stato: 'fatto', risposta: 'ecco', sintetica: false }]);
  });

  it('Una domanda in fila si toglie; quella a cui Claude sta rispondendo no', async () => {
    const f = margineFinto();
    const a = f.m.chiedi('s1', null, 'A1')!, b = f.m.chiedi('s1', null, 'B1')!;
    f.m.togliDomanda('s1', a, f.chat(a)!.domande[0]!.id);
    expect(f.chat(a)!.domande).toHaveLength(1);
    // Era l'unica: se ne va anche la chat.
    f.m.togliDomanda('s1', b, f.chat(b)!.domande[0]!.id);
    expect(f.chat(b)).toBeUndefined();
    expect(f.cambi.at(-1)).toEqual({ idSessione: 's1', idChat: b, chat: null });
    await f.rispondi(0, 'a1');
    expect(f.richieste).toHaveLength(1);
  });

  it('Eliminata mentre Claude risponde: la risposta si scarta e la fila prosegue', async () => {
    const f = margineFinto();
    const a = f.m.chiedi('s1', null, 'A1')!, b = f.m.chiedi('s1', null, 'B1')!;
    f.m.elimina('s1', a);
    await f.rispondi(0, 'a1');
    expect(f.m.elenco('s1').map((c) => c.id)).toEqual([b]);
    expect(f.richieste[1]!.domanda).toBe('B1');
  });

  it('La risposta è da leggere finché non la si guarda', async () => {
    const f = margineFinto();
    const a = f.m.chiedi('s1', null, 'A1')!;
    expect(f.chat(a)!.daLeggere).toBe(false);
    await f.rispondi(0, 'a1');
    expect(f.chat(a)!.daLeggere).toBe(true);
    f.m.letta('s1', a);
    expect(f.chat(a)!.daLeggere).toBe(false);
    const quanti = f.cambi.length;
    f.m.letta('s1', a);
    expect(f.cambi).toHaveLength(quanti);
  });

  it('Rinominare: spazi tolti, ottanta caratteri al più, un nome vuoto non cambia nulla', () => {
    const f = margineFinto();
    const a = f.m.chiedi('s1', null, 'A1')!;
    f.m.rinomina('s1', a, '  Scelta   del\ndatabase ');
    expect(f.chat(a)!.titolo).toBe('Scelta del database');
    f.m.rinomina('s1', a, '   ');
    expect(f.chat(a)!.titolo).toBe('Scelta del database');
    f.m.rinomina('s1', a, 'x'.repeat(200));
    expect(f.chat(a)!.titolo).toHaveLength(80);
  });

  it('Ogni cambiamento si salva e si annuncia', async () => {
    const f = margineFinto();
    const a = f.m.chiedi('s1', null, 'A1')!;
    await f.rispondi(0, 'a1');
    expect(f.disco.get('s1')).toEqual(f.m.elenco('s1'));
    expect(f.cambi.map((c) => c.chat?.domande[0]?.stato)).toEqual(['in-fila', 'attesa', 'fatto']);
    f.m.elimina('s1', a);
    expect(f.disco.get('s1')).toEqual([]);
  });

  it('Rimaste a metà alla chiusura di AI Lab: interrotte, e si possono riprovare', async () => {
    const d = (id: string, stato: 'fatto' | 'attesa' | 'in-fila') => ({ id, domanda: id, risposta: stato === 'fatto' ? 'sì' : '', stato, esito: '' as const, motivo: '', sintetica: false });
    const f = margineFinto({ s1: [{ id: 'c', titolo: 'T', creataIl: 'x', aggiornataIl: 'x', daLeggere: false, domande: [d('d1', 'fatto'), d('d2', 'attesa'), d('d3', 'in-fila')] }] });
    expect(f.chat('c')!.domande.map((x) => [x.stato, x.esito])).toEqual([['fatto', ''], ['errore', 'interrotta'], ['errore', 'interrotta']]);
    expect(f.richieste).toEqual([]);
    f.m.riprova('s1', 'c', 'd2');
    expect(f.richieste[0]).toMatchObject({ domanda: 'd2', storia: [{ domanda: 'd1', risposta: 'sì' }] });
  });

  it('Sessione eliminata: spariscono dal disco e una risposta in arrivo non le riporta', async () => {
    const f = margineFinto();
    f.m.chiedi('s1', null, 'A1');
    f.m.chiedi('s1', null, 'B1');
    f.m.dimentica('s1');
    await f.rispondi(0, 'a1');
    expect(f.disco.has('s1')).toBe(false);
    expect(f.m.elenco('s1')).toEqual([]);
    expect(f.richieste).toHaveLength(1);
  });

  it('Se il file non si lascia leggere per un momento, le chat salvate non si perdono', async () => {
    const vecchia: ChatAMargine = { id: 'v', titolo: 'V', creataIl: 'x', aggiornataIl: 'x', daLeggere: false, domande: [{ id: 'd', domanda: 'V?', risposta: 'sì', stato: 'fatto', esito: '', motivo: '', sintetica: false }] };
    const f = margineFinto({ s1: [vecchia] });
    f.opzioni.letturaRotta = true;
    expect(f.m.elenco('s1')).toEqual([]);
    const a = f.m.chiedi('s1', null, 'A1')!;
    expect(f.disco.get('s1')).toEqual([vecchia]);
    f.opzioni.letturaRotta = false;
    await f.rispondi(0, 'a1');
    expect(f.m.elenco('s1').map((c) => c.id)).toEqual(['v', a]);
    expect(f.disco.get('s1')).toEqual(f.m.elenco('s1'));
    // La finestra, che non le aveva viste, le riceve.
    expect(f.cambi.some((c) => c.idChat === 'v' && c.chat?.titolo === 'V')).toBe(true);
  });

  it('Se il file non si lascia togliere, l’eliminazione della sessione prosegue', () => {
    const f = margineFinto();
    f.m.chiedi('s1', null, 'A1');
    f.opzioni.discoRotto = true;
    expect(() => f.m.dimentica('s1')).not.toThrow();
  });

  it('Se il disco rifiuta, la chat prosegue lo stesso', async () => {
    const f = margineFinto();
    f.opzioni.discoRotto = true;
    const a = f.m.chiedi('s1', null, 'A1')!;
    await f.rispondi(0, 'a1');
    expect(f.chat(a)!.domande[0]!.risposta).toBe('a1');
    expect(f.registro.length).toBeGreaterThan(0);
  });
});
