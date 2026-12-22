import { describe, expect, it } from 'vitest';
import { creaMediator } from '../../src/application/ApplicationRegistration';
import { appError } from '../../src/application/Common/Errors/AppError';
import { Result } from '../../src/application/Common/Results/Result';
import { AggiungiProgettoCommand } from '../../src/application/Progetti/Commands/AggiungiProgetto/AggiungiProgettoCommand';
import { CreaSessioneCommand } from '../../src/application/Sessioni/Commands/CreaSessione/CreaSessioneCommand';
import { CommitCommand } from '../../src/application/Versioni/Commands/Commit/CommitCommand';
import { CambiaRamoCommand } from '../../src/application/Versioni/Commands/CambiaRamo/CambiaRamoCommand';
import { CreaWorktreeCommand } from '../../src/application/Versioni/Commands/CreaWorktree/CreaWorktreeCommand';
import { RamiQuery } from '../../src/application/Versioni/Queries/Rami/RamiQuery';
import { ContenutoFileQuery } from '../../src/application/File/Queries/ContenutoFile/ContenutoFileQuery';
import { porteFinte } from './PorteFinte';
import { CronologiaQuery, FileDelCommitQuery } from '../../src/application/Versioni/Queries/Cronologia/CronologiaQuery';
import { ModificheSessioneQuery } from '../../src/application/Versioni/Queries/ModificheSessione/ModificheSessioneQuery';

async function preparato() {
  const f = porteFinte({ cartelle: { 'C:\\p': true } });
  (f.porte.lettoreGit as { radice: (c: string) => Promise<string | undefined> }).radice = async () => 'C:\\p';
  const m = creaMediator(f.porte);
  const p = await m.invia(new AggiungiProgettoCommand('C:\\p', 'P'));
  if (!p.ok) throw new Error('progetto');
  const s = await m.invia(new CreaSessioneCommand(p.value.id, 'area Ordini', 'claude'));
  if (!s.ok) throw new Error('sessione');
  return { f, m, id: s.value.id };
}

describe('Versioni e File', () => {
  it('Un commit fatto dal pannello e uno trovato nel registro di Claude vanno alla sessione giusta; gli altri restano senza', async () => {
    const { f, m, id } = await preparato();
    const altra = await m.invia(new CreaSessioneCommand(f.porte.repositorySessioni.trova(id)!.istantanea.idProgetto, 'resi', 'claude'));
    if (!altra.ok) throw new Error();
    const commit = (h: string) => ({ hash: h, hashCorto: h.slice(0, 7), titolo: h, autore: 'a', data: '2026-12-15T10:00:00Z', riferimenti: [], nonInviato: false });
    (f.porte.lettoreGit as { cronologia: () => Promise<unknown> }).cronologia = async () => [commit('abc1234ffff'), commit('0abc123eeee'), commit('9999999dddd')];
    (f.porte.lettoreConsumi as { leggi: (a: string, c: string) => Promise<unknown> }).leggi = async (_a, c) =>
      c === f.porte.repositorySessioni.trova(altra.value.id)!.istantanea.idConversazione ? { commitFatti: ['0abc123'] } : undefined;
    expect((await m.invia(new CommitCommand(id, ['a.txt'], 'msg', false, false))).ok).toBe(true);
    const r = await m.invia(new CronologiaQuery(id, 50));
    if (!r.ok) throw new Error(r.error.message);
    expect(r.value.commit.map((c) => c.sessione ? [c.sessione.id === id ? 'questa' : 'altra', c.sessione.origine] : null)).toEqual([['questa', 'ade'], ['altra', 'registro'], null]);
  });

  it('Un push fallito non annulla il commit: torna il commit fatto, con il motivo', async () => {
    const { f, m, id } = await preparato();
    (f.porte.scrittoreGit as { push: () => Promise<unknown> }).push = async () => Result.failure(appError('VER_005', 'k', 'Git non è riuscito', 'Failure', 'nessun remoto'));
    const r = await m.invia(new CommitCommand(id, ['a.cs'], 'feat: x', false, true));
    expect(r.ok && r.value).toEqual({ hash: 'abc1234', inviato: false, motivoInvio: 'nessun remoto' });
  });
  it('Il commit rifiuta messaggi vuoti, nessun file e percorsi fuori dalla copia', async () => {
    const { m, id } = await preparato();
    const codici = await Promise.all([
      m.invia(new CommitCommand(id, ['a.cs'], '  ', false, false)),
      m.invia(new CommitCommand(id, [], 'x', false, false)),
      m.invia(new CommitCommand(id, ['../fuori'], 'x', false, false)),
    ]);
    expect(codici.map((r) => !r.ok && r.error.code)).toEqual(['VER_007', 'VER_008', 'VER_009']);
  });
  it('Un file cancellato si vede dalle differenze; uno che non esiste è FIL_002; fuori dalla cartella FIL_001', async () => {
    const { f, m, id } = await preparato();
    (f.porte.lettoreGit as { diff: (r: string, p: string) => Promise<string> }).diff = async (_r, p) => (p === 'via.cs' ? '@@ -1,1 +0,0 @@\n-riga' : '');
    const via = await m.invia(new ContenutoFileQuery(id, 'via.cs', true));
    const mai = await m.invia(new ContenutoFileQuery(id, 'mai.cs', true));
    const fuori = await m.invia(new ContenutoFileQuery(id, '..\\x', true));
    expect(via.ok && via.value.rimozioni).toBe(1);
    expect([!mai.ok && mai.error.code, !fuori.ok && fuori.error.code]).toEqual(['FIL_002', 'FIL_001']);
  });
});

describe('Git del progetto, senza sessione', () => {
  it('Commit, modifiche e cronologia funzionano su una copia del progetto; il commit non va a nessuna sessione', async () => {
    const { f, m, id } = await preparato();
    const idProgetto = f.porte.repositorySessioni.trova(id)!.istantanea.idProgetto;
    (f.porte.lettoreGit as { copieDiLavoro: () => Promise<unknown> }).copieDiLavoro = async () => [{ percorso: 'C:\\p', ramo: 'main', principale: true }, { percorso: 'C:\\p-sconti', ramo: 'sconti', principale: false }];
    (f.porte.lettoreGit as { cronologia: () => Promise<unknown> }).cronologia = async () => [{ hash: 'abc1234ffff', hashCorto: 'abc1234', titolo: 't', autore: 'a', data: '2026-12-15T10:00:00Z', riferimenti: [], nonInviato: false }];
    const copia = { idProgetto, percorso: 'c:/p/' };
    expect((await m.invia(new CommitCommand(copia, ['a.txt'], 'msg', false, false))).ok).toBe(true);
    const mod = await m.invia(new ModificheSessioneQuery(copia, '2026-12-16'));
    expect(mod.ok && mod.value.sessioni.map((s) => s.nome)).toEqual(['area Ordini']);
    const r = await m.invia(new CronologiaQuery(copia, 50));
    expect(r.ok && r.value.commit.map((c) => c.sessione ?? null)).toEqual([null]);
    expect((await m.invia(new FileDelCommitQuery(copia, 'abc1234'))).ok).toBe(true);
  });
  it('Un percorso che non è una copia di lavoro del progetto è VER_004; un progetto inesistente PRG_004', async () => {
    const { f, m, id } = await preparato();
    const idProgetto = f.porte.repositorySessioni.trova(id)!.istantanea.idProgetto;
    (f.porte.lettoreGit as { copieDiLavoro: () => Promise<unknown> }).copieDiLavoro = async () => [{ percorso: 'C:\\p', ramo: 'main', principale: true }];
    const fuori = await m.invia(new CommitCommand({ idProgetto, percorso: 'C:\\Windows' }, ['a.txt'], 'msg', false, false));
    const nessuno = await m.invia(new CronologiaQuery({ idProgetto: 'nessuno', percorso: 'C:\\p' }, 10));
    expect([!fuori.ok && fuori.error.code, !nessuno.ok && nessuno.error.code]).toEqual(['VER_004', 'PRG_004']);
  });
});

describe('Rami', () => {
  async function conRami() {
    const { f, m, id } = await preparato();
    const chiamate: unknown[][] = [];
    Object.assign(f.porte.lettoreGit, {
      rami: async () => ['main', 'sconti'], ramiRemoti: async () => ['main', 'resi'], ramoBase: async () => 'main',
      copieDiLavoro: async () => [{ percorso: 'C:\\p', ramo: 'main', principale: true }, { percorso: 'C:\\p.worktrees\\sconti', ramo: 'sconti', principale: false }],
    });
    Object.assign(f.porte.scrittoreGit, {
      cambiaRamo: async (...a: unknown[]) => { chiamate.push(a); return Result.success(undefined); },
      aggiungiWorktree: async (...a: unknown[]) => { chiamate.push(a); return Result.success(undefined); },
    });
    const progetto = f.porte.repositorySessioni.trova(id)!.istantanea.idProgetto;
    (f.porte.repositoryProgetti.trova(progetto)!.dati as { haGit: boolean }).haGit = true;
    return { f, m, id, progetto, chiamate };
  }
  it('L elenco dice dove siamo, quali rami sono occupati e quali stanno solo sul remoto', async () => {
    const { m, id } = await conRami();
    const r = await m.invia(new RamiQuery(id));
    expect(r.ok && r.value.corrente).toBe('main');
    expect(r.ok && r.value.locali.map((x) => [x.nome, x.occupato !== null])).toEqual([['main', false], ['sconti', true]]);
    expect(r.ok && r.value.soloRemoti).toEqual(['resi']);
  });
  it('Si passa solo a un ramo che esiste; uno solo remoto nasce dal remoto', async () => {
    const { m, id, chiamate } = await conRami();
    const no = await m.invia(new CambiaRamoCommand(id, '--force'));
    expect(!no.ok && no.error.code).toBe('VER_012');
    expect((await m.invia(new CambiaRamoCommand(id, 'sconti'))).ok).toBe(true);
    expect((await m.invia(new CambiaRamoCommand(id, 'resi'))).ok).toBe(true);
    expect(chiamate).toEqual([['C:\\p', 'sconti', false], ['C:\\p', 'resi', true]]);
  });
  it('Un worktree parte da un ramo solo remoto anche quando il fetch non riesce, e lo dice', async () => {
    const { f, m, progetto, chiamate } = await conRami();
    (f.porte.scrittoreGit as { aggiornaDalRemoto: () => Promise<unknown> }).aggiornaDalRemoto = async () => Result.failure(appError('VER_003', 'k', 'no', 'Unavailable'));
    const r = await m.invia(new CreaWorktreeCommand(progetto, 'uno', '', 'resi', true, undefined, true));
    expect(r.ok && r.value.avvisoRemoto?.codice).toBe('worktree.remotoGiaScaricato');
    expect(chiamate[0]![3]).toBe('origin/resi');
    const opzione = await m.invia(new CreaWorktreeCommand(progetto, 'due', '', '--detach'));
    expect(!opzione.ok && opzione.error.code).toBe('VER_006');
  });
});
