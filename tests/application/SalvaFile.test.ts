import { describe, expect, it } from 'vitest';
import { creaMediator } from '../../src/application/ApplicationRegistration';
import { AggiungiProgettoCommand } from '../../src/application/Progetti/Commands/AggiungiProgetto/AggiungiProgettoCommand';
import { CreaSessioneCommand } from '../../src/application/Sessioni/Commands/CreaSessione/CreaSessioneCommand';
import { SalvaFileCommand } from '../../src/application/File/Commands/SalvaFile/SalvaFileCommand';
import { ContenutoFileQuery } from '../../src/application/File/Queries/ContenutoFile/ContenutoFileQuery';
import { porteFinte } from './PorteFinte';

async function preparato() {
  const f = porteFinte({ cartelle: { 'C:\\p': true } });
  (f.porte.lettoreGit as { radice: (c: string) => Promise<string | undefined> }).radice = async () => 'C:\\p';
  const m = creaMediator(f.porte);
  const p = await m.invia(new AggiungiProgettoCommand('C:\\p', 'P'));
  if (!p.ok) throw new Error('progetto');
  const s = await m.invia(new CreaSessioneCommand(p.value.id, 'area Ordini', 'claude'));
  if (!s.ok) throw new Error('sessione');
  f.disco.set('C:\\p\\src\\a.cs', 'uno\r\ndue\r\n');
  f.versioni.set('C:\\p\\src\\a.cs', 1);
  return { f, m, id: s.value.id };
}

describe('Salvataggio dei file', () => {
  it('Salva con gli a capo del file e restituisce la nuova versione, che vale per il salvataggio successivo', async () => {
    const { f, m, id } = await preparato();
    const letto = await m.invia(new ContenutoFileQuery(id, 'src/a.cs', true));
    if (!letto.ok) throw new Error(letto.error.message);
    const r = await m.invia(new SalvaFileCommand(id, 'src/a.cs', true, 'uno\ntre\n', letto.value.versione));
    if (!r.ok) throw new Error(r.error.message);
    expect(f.disco.get('C:\\p\\src\\a.cs')).toBe('uno\r\ntre\r\n');
    expect(r.value.versione).not.toBe(letto.value.versione);
    const ancora = await m.invia(new SalvaFileCommand(id, 'src/a.cs', true, 'quattro\n', r.value.versione));
    expect(ancora.ok).toBe(true);
    expect(f.disco.get('C:\\p\\src\\a.cs')).toBe('quattro\r\n');
  });
  it('Se l agente ha cambiato il file dopo l apertura, non sovrascrive: FIL_004', async () => {
    const { f, m, id } = await preparato();
    const letto = await m.invia(new ContenutoFileQuery(id, 'src/a.cs', true));
    if (!letto.ok) throw new Error(letto.error.message);
    await f.porte.scrittoreFile.scrivi('C:\\p\\src\\a.cs', 'dell agente\r\n');
    const r = await m.invia(new SalvaFileCommand(id, 'src/a.cs', true, 'mio\n', letto.value.versione));
    expect(!r.ok && r.error.code).toBe('FIL_004');
    expect(f.disco.get('C:\\p\\src\\a.cs')).toBe('dell agente\r\n');
  });
  it('Rifiuta percorsi fuori dalla cartella (FIL_001), file spariti (FIL_002) e file binari (FIL_003)', async () => {
    const { f, m, id } = await preparato();
    f.disco.set('C:\\p\\img.bin', 'x' + String.fromCharCode(0) + 'y');
    const codici = await Promise.all([
      m.invia(new SalvaFileCommand(id, '../fuori.txt', true, 'x', 'v1')),
      m.invia(new SalvaFileCommand(id, 'mai.cs', true, 'x', 'v1')),
      m.invia(new SalvaFileCommand(id, 'img.bin', true, 'x', 'vundefined')),
    ]);
    expect(codici.map((r) => !r.ok && r.error.code)).toEqual(['FIL_001', 'FIL_002', 'FIL_003']);
    expect(f.disco.has('C:\\p\\mai.cs')).toBe(false);
  });
  it('Un file non UTF-8 non si salva (FIL_003); una scrittura che fallisce diventa FIL_005 e il file resta com era', async () => {
    const { f, m, id } = await preparato();
    f.disco.set('C:\\p\\ansi.txt', 'caff' + String.fromCharCode(0xfffd));
    const ansi = await m.invia(new SalvaFileCommand(id, 'ansi.txt', true, 'x', 'vundefined'));
    expect(!ansi.ok && ansi.error.code).toBe('FIL_003');
    (f.porte.scrittoreFile as { scrivi: () => Promise<void> }).scrivi = async () => { throw new Error('EPERM'); };
    const r = await m.invia(new SalvaFileCommand(id, 'src/a.cs', true, 'x', 'v1'));
    expect(!r.ok && [r.error.code, r.error.description]).toEqual(['FIL_005', 'EPERM']);
    expect(f.disco.get('C:\\p\\src\\a.cs')).toBe('uno\r\ndue\r\n');
  });
  it('Un file troppo grande per essere letto per intero non si salva: perderebbe la coda', async () => {
    const { f, m, id } = await preparato();
    const leggi = f.porte.lettoreFile.leggi;
    (f.porte.lettoreFile as { leggi: typeof leggi }).leggi = async (p, n) => { const t = await leggi(p, n); return t && { ...t, troppoGrande: true }; };
    const r = await m.invia(new SalvaFileCommand(id, 'src/a.cs', true, 'x', 'v1'));
    expect(!r.ok && r.error.code).toBe('FIL_003');
    expect(f.disco.get('C:\\p\\src\\a.cs')).toBe('uno\r\ndue\r\n');
  });
});
