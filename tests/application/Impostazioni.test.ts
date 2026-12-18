import { describe, expect, it } from 'vitest';
import { creaMediator } from '../../src/application/ApplicationRegistration';
import { Result } from '../../src/application/Common/Results/Result';
import { appError } from '../../src/application/Common/Errors/AppError';
import { AggiungiProgettoCommand } from '../../src/application/Progetti/Commands/AggiungiProgetto/AggiungiProgettoCommand';
import { ImpostaProgettoCommand } from '../../src/application/Progetti/Commands/ImpostaProgetto/ImpostaProgettoCommand';
import { TogliProgettoCommand } from '../../src/application/Progetti/Commands/TogliProgetto/TogliProgettoCommand';
import { CreaSessioneCommand } from '../../src/application/Sessioni/Commands/CreaSessione/CreaSessioneCommand';
import { CreaWorktreeCommand } from '../../src/application/Versioni/Commands/CreaWorktree/CreaWorktreeCommand';
import { RimuoviWorktreeCommand } from '../../src/application/Versioni/Commands/RimuoviWorktree/RimuoviWorktreeCommand';
import { EsaminaCartellaQuery } from '../../src/application/Progetti/Queries/EsaminaCartella/EsaminaCartellaQuery';
import { porteFinte } from './PorteFinte';

const base = { nome: 'P', agentePredefinito: 'codex', modello: 'gpt-5', doveLavorano: 'worktree', comandoPreparazione: 'npm ci', note: 'Le migrazioni passano da una sessione sola.' };

async function preparato(git = true) {
  const f = porteFinte({ cartelle: { 'C:\\p': git } });
  const m = creaMediator(f.porte);
  const p = await m.invia(new AggiungiProgettoCommand('C:\\p', 'P'));
  if (!p.ok) throw new Error('progetto');
  return { f, m, id: p.value.id };
}

describe('Impostazioni del progetto', () => {
  it('Si salvano e valgono per le nuove sessioni: agente e modello partono da qui', async () => {
    const { m, id } = await preparato();
    const r = await m.invia(new ImpostaProgettoCommand(id, base));
    expect(r.ok && r.value).toMatchObject({ agentePredefinito: 'codex', modello: 'gpt-5', doveLavorano: 'worktree', comandoPreparazione: 'npm ci' });
    const s = await m.invia(new CreaSessioneCommand(id, 'x', 'codex'));
    const altro = await m.invia(new CreaSessioneCommand(id, 'y', 'claude', '', ''));
    expect([s.ok && s.value.modello, altro.ok && altro.value.modello]).toEqual(['gpt-5', '']);
  });
  it('Senza Git le sessioni lavorano per forza nella cartella principale', async () => {
    const { m, id } = await preparato(false);
    const r = await m.invia(new ImpostaProgettoCommand(id, base));
    expect(r.ok && r.value.doveLavorano).toBe('principale');
  });
  it('Rifiuta modello, comando, note e argomenti non validi con il loro codice', async () => {
    const { m, id } = await preparato();
    const codici = await Promise.all([
      m.invia(new ImpostaProgettoCommand(id, { ...base, modello: 'opus; rm' })),
      m.invia(new ImpostaProgettoCommand(id, { ...base, comandoPreparazione: 'a\nb' })),
      m.invia(new ImpostaProgettoCommand(id, { ...base, note: 'x'.repeat(4001) })),
      m.invia(new ImpostaProgettoCommand(id, { ...base, agentePredefinito: 'gemini' })),
      m.invia(new CreaSessioneCommand(id, 'x', 'claude', '', undefined, 'a\nb')),
    ]);
    expect(codici.map((r) => !r.ok && r.error.code)).toEqual(['PRG_005', 'PRG_006', 'PRG_007', 'PRG_009', 'SES_006']);
  });
  it('Togliere un progetto lo dimentica con le sue sessioni, ma non se una è aperta', async () => {
    const { f, m, id } = await preparato();
    const s = await m.invia(new CreaSessioneCommand(id, 'x', 'claude'));
    if (!s.ok) throw new Error('sessione');
    (f.porte.avviatoreAgenti as { eVivo: (x: string) => boolean }).eVivo = () => true;
    const no = await m.invia(new TogliProgettoCommand(id));
    expect(!no.ok && no.error.code).toBe('PRG_008');
    (f.porte.avviatoreAgenti as { eVivo: (x: string) => boolean }).eVivo = () => false;
    expect((await m.invia(new TogliProgettoCommand(id))).ok).toBe(true);
    expect([f.porte.repositoryProgetti.elenco().length, f.porte.repositorySessioni.elenco().length]).toEqual([0, 0]);
  });
  it('Un worktree nuovo riceve i file locali e il comando di preparazione; se il comando fallisce il worktree resta, con un avviso', async () => {
    const { f, m, id } = await preparato();
    await m.invia(new ImpostaProgettoCommand(id, base));
    const eseguiti: string[] = [];
    (f.porte.lettoreGit as { fileLocaliDaCopiare: () => Promise<string[]> }).fileLocaliDaCopiare = async () => ['.env'];
    (f.porte.preparatoreWorktree as { copia: (...a: unknown[]) => Promise<number> }).copia = async () => 1;
    (f.porte.preparatoreWorktree as { esegui: (c: string, k: string) => Promise<unknown> }).esegui = async (_c, k) => { eseguiti.push(k); return Result.failure(appError('VER_011', 'k', 'non riuscito', 'Failure', 'npm ERR')); };
    const r = await m.invia(new CreaWorktreeCommand(id, 'prova', ''));
    expect(eseguiti).toEqual(['npm ci']);
    expect(r.ok && r.value).toMatchObject({ copiati: 1, ramo: 'ade/prova' });
    expect(r.ok && r.value.avvisoPreparazione?.description).toContain('npm ERR');
  });
  it('Un worktree può partire dal ramo aggiornato dal remoto; se il remoto non risponde parte dal locale, con un avviso', async () => {
    const { f, m, id } = await preparato();
    await m.invia(new ImpostaProgettoCommand(id, { ...base, comandoPreparazione: '' }));
    let partenza: string | undefined;
    let aggiornato: string | undefined;
    let remotoOk = true;
    (f.porte.lettoreGit as { ramoBase: () => Promise<string> }).ramoBase = async () => 'main';
    (f.porte.scrittoreGit as { aggiungiWorktree: (...a: (string | undefined)[]) => Promise<unknown> }).aggiungiWorktree = async (_r, _p, _ramo, b) => { partenza = b; return Result.success(undefined); };
    (f.porte.scrittoreGit as { aggiornaDalRemoto: (r: string, ramo: string) => Promise<unknown> }).aggiornaDalRemoto = async (_r, ramo) => { aggiornato = ramo; return remotoOk ? Result.success(undefined) : Result.failure(appError('VER_003', 'k', 'Git non è riuscito', 'Unavailable', 'rete assente')); };
    const si = await m.invia(new CreaWorktreeCommand(id, 'uno', '', '', true, undefined, true));
    expect([aggiornato, partenza, si.ok && si.value.avvisoRemoto]).toEqual(['main', 'origin/main', undefined]);
    remotoOk = false;
    const no = await m.invia(new CreaWorktreeCommand(id, 'due', '', '', true, undefined, true));
    expect(partenza).toBe('main');
    expect(no.ok && no.value.avvisoRemoto?.testo).toContain('rete assente');
  });
  it('Per un worktree si può saltare la copia e cambiare o togliere il comando, e scegliere da dove parte', async () => {
    const { f, m, id } = await preparato();
    await m.invia(new ImpostaProgettoCommand(id, base));
    const eseguiti: string[] = [];
    let copiati = 0;
    let partenza: string | undefined;
    (f.porte.lettoreGit as { fileLocaliDaCopiare: () => Promise<string[]> }).fileLocaliDaCopiare = async () => ['.env'];
    (f.porte.preparatoreWorktree as { copia: (...a: unknown[]) => Promise<number> }).copia = async () => ++copiati;
    (f.porte.preparatoreWorktree as { esegui: (c: string, k: string) => Promise<unknown> }).esegui = async (_c, k) => { eseguiti.push(k); return Result.success(undefined); };
    (f.porte.scrittoreGit as { aggiungiWorktree: (...a: (string | undefined)[]) => Promise<unknown> }).aggiungiWorktree = async (_r, _p, _ramo, b) => { partenza = b; return Result.success(undefined); };
    await m.invia(new CreaWorktreeCommand(id, 'uno', '', 'feature/x', false, ''));
    await m.invia(new CreaWorktreeCommand(id, 'due', '', '', true, 'dotnet restore'));
    expect([copiati, eseguiti, partenza]).toEqual([1, ['dotnet restore'], undefined]);
    const no = await m.invia(new CreaWorktreeCommand(id, 'tre', '', '', true, 'a\nb'));
    expect(!no.ok && no.error.code).toBe('PRG_006');
  });
  it('Prima di aggiungere una cartella, AI Lab dice cosa ci ha trovato; una già aggiunta è PRG_003', async () => {
    const f = porteFinte({ cartelle: { 'C:\\q': false } });
    const m = creaMediator(f.porte);
    const r = await m.invia(new EsaminaCartellaQuery('C:\\q'));
    expect(r.ok && r.value).toMatchObject({ git: null, claude: { istruzioni: false, skill: 0 }, codex: { istruzioni: false } });
    await m.invia(new AggiungiProgettoCommand('C:\\q', ''));
    const d = await m.invia(new EsaminaCartellaQuery('C:\\q'));
    expect(!d.ok && d.error.code).toBe('PRG_003');
  });
  it('Un worktree con modifiche si rimuove solo accettando di perderle; un ramo non eliminato è un avviso, non un errore', async () => {
    const { f, m, id } = await preparato();
    const wt = 'C:\\p.worktrees\\x';
    let copie = [{ percorso: 'C:\\p', ramo: 'main', principale: true }, { percorso: wt, ramo: 'ade/x', principale: false }];
    const lg = f.porte.lettoreGit as unknown as Record<string, unknown>;
    lg.copieDiLavoro = async () => copie;
    lg.confronta = async () => ({ avantiBase: 0, dietroBase: 0, unito: false, commit: [], modifiche: [{ percorso: 'a.cs', aggiunte: 1, rimozioni: 0, nuovo: false }], ultimoCommit: null });
    const sg = f.porte.scrittoreGit as unknown as Record<string, unknown>;
    const forzature: boolean[] = [];
    sg.rimuoviWorktree = async (_r: string, _p: string, forza: boolean) => { forzature.push(forza); copie = copie.slice(0, 1); return Result.failure(appError('VER_006', 'k', 'Permission denied', 'Failure')); };
    sg.eliminaRamo = async () => Result.failure(appError('VER_006', 'k', 'ramo occupato', 'Failure'));
    const no = await m.invia(new RimuoviWorktreeCommand(id, wt));
    expect(!no.ok && no.error.code).toBe('VER_005');
    const si = await m.invia(new RimuoviWorktreeCommand(id, wt, true, true));
    expect(si.ok && si.value.motivoRamo?.message).toContain('ramo occupato');
    expect(forzature).toEqual([true]);
  });
});
