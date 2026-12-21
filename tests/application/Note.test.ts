import { describe, expect, it } from 'vitest';
import { creaMediator } from '../../src/application/ApplicationRegistration';
import { AggiungiProgettoCommand } from '../../src/application/Progetti/Commands/AggiungiProgetto/AggiungiProgettoCommand';
import { CreaNotaCommand } from '../../src/application/Note/Commands/CreaNota/CreaNotaCommand';
import { EliminaNotaCommand } from '../../src/application/Note/Commands/EliminaNota/EliminaNotaCommand';
import { SalvaNotaCommand } from '../../src/application/Note/Commands/SalvaNota/SalvaNotaCommand';
import { ElencoNoteQuery } from '../../src/application/Note/Queries/ElencoNote/ElencoNoteQuery';
import { LeggiNotaQuery } from '../../src/application/Note/Queries/LeggiNota/LeggiNotaQuery';
import { eNomeNota, haImmaginiIncorporate, nomeDaTitolo, titoloDaTesto } from '../../src/domain/Note/Policies/NomiNote';
import { porteFinte } from './PorteFinte';

const CARTELLA = 'C:\\p\\.ailab\\note';

async function preparato() {
  const f = porteFinte({ cartelle: { 'C:\\p': true } });
  const m = creaMediator(f.porte);
  const p = await m.invia(new AggiungiProgettoCommand('C:\\p', 'P'));
  if (!p.ok) throw new Error('progetto');
  return { f, m, id: p.value.id };
}

describe('Note di progetto: nomi e titoli', () => {
  it('Il nome viene dal titolo, senza accenti né simboli; i nomi pericolosi sono rifiutati', () => {
    expect(nomeDaTitolo('Riunione di avvio — però!')).toBe('riunione-di-avvio-pero.md');
    expect(nomeDaTitolo('???')).toBe('nota.md');
    expect(nomeDaTitolo('con')).toBe('nota.md');
    expect(eNomeNota('riunione.md')).toBe(true);
    for (const n of ['../x.md', 'a/b.md', 'a\\b.md', '.nascosta.md', 'x.txt', 'con.md', 'x .md', 'x..md', 'C:x.md']) expect(eNomeNota(n), n).toBe(false);
  });
  it('Il titolo è la prima riga con del testo, senza i #', () => {
    expect(titoloDaTesto('\n\n## Decisioni ##\nresto')).toBe('Decisioni');
    expect(titoloDaTesto('Solo testo')).toBe('Solo testo');
    expect(titoloDaTesto('')).toBe('');
  });
  it('Riconosce le immagini incorporate', () => {
    expect(haImmaginiIncorporate('![x](data:image/png;base64,AAA)')).toBe(true);
    expect(haImmaginiIncorporate('<img src="blob:file:///1">')).toBe(true);
    expect(haImmaginiIncorporate('![x](immagini/a.png) e la parola data: qui')).toBe(false);
  });
});

describe('Note di progetto', () => {
  it('Crea, elenca in ordine di titolo, legge, salva con la versione; un secondo titolo uguale prende un numero', async () => {
    const { f, m, id } = await preparato();
    const a = await m.invia(new CreaNotaCommand(id, 'Zeta'));
    const b = await m.invia(new CreaNotaCommand(id, '  Alfa  '));
    const c = await m.invia(new CreaNotaCommand(id, 'Alfa'));
    expect([a, b, c].map((r) => (r.ok ? r.value.nome : r.error.code))).toEqual(['zeta.md', 'alfa.md', 'alfa-2.md']);
    expect(f.disco.get(CARTELLA + '\\alfa.md')).toBe('# Alfa\n');
    const elenco = await m.invia(new ElencoNoteQuery(id));
    expect(elenco.ok && elenco.value.map((v) => [v.nome, v.titolo])).toEqual([['alfa.md', 'Alfa'], ['alfa-2.md', 'Alfa'], ['zeta.md', 'Zeta']]);
    const letta = await m.invia(new LeggiNotaQuery(id, 'alfa.md'));
    if (!letta.ok) throw new Error(letta.error.message);
    const s = await m.invia(new SalvaNotaCommand(id, 'alfa.md', '# Alfa\n\nTesto.\n', letta.value.versione));
    expect(s.ok).toBe(true);
    expect(f.disco.get(CARTELLA + '\\alfa.md')).toBe('# Alfa\n\nTesto.\n');
  });

  it('Non sovrascrive una nota cambiata sul disco (NOT_005) e non salva immagini incorporate (NOT_006)', async () => {
    const { f, m, id } = await preparato();
    await m.invia(new CreaNotaCommand(id, 'Nota'));
    const letta = await m.invia(new LeggiNotaQuery(id, 'nota.md'));
    if (!letta.ok) throw new Error(letta.error.message);
    const img = await m.invia(new SalvaNotaCommand(id, 'nota.md', '![x](data:image/png;base64,AAAA)', letta.value.versione));
    expect(!img.ok && img.error.code).toBe('NOT_006');
    await f.porte.scrittoreFile.scrivi(CARTELLA + '\\nota.md', '# Dell agente\n');
    const r = await m.invia(new SalvaNotaCommand(id, 'nota.md', '# Mia\n', letta.value.versione));
    expect(!r.ok && r.error.code).toBe('NOT_005');
    expect(f.disco.get(CARTELLA + '\\nota.md')).toBe('# Dell agente\n');
  });

  it('Nomi fuori dalla cartella, titoli non validi, progetti e note che non ci sono', async () => {
    const { f, m, id } = await preparato();
    f.disco.set('C:\\p\\segreto.md', 'x');
    for (const r of [await m.invia(new LeggiNotaQuery(id, '..\\segreto.md')), await m.invia(new EliminaNotaCommand(id, '../segreto.md'))]) expect(!r.ok && r.error.code).toBe('NOT_001');
    expect(f.disco.has('C:\\p\\segreto.md')).toBe(true);
    for (const t of ['', '   ', 'due\nrighe', 'x'.repeat(121)]) { const r = await m.invia(new CreaNotaCommand(id, t)); expect(!r.ok && r.error.code).toBe('NOT_002'); }
    const n = await m.invia(new LeggiNotaQuery(id, 'manca.md'));
    expect(!n.ok && n.error.code).toBe('NOT_003');
    const p = await m.invia(new ElencoNoteQuery('nessuno'));
    expect(!p.ok && p.error.code).toBe('PRG_004');
    const vuoto = await m.invia(new ElencoNoteQuery(id));
    expect(vuoto.ok && vuoto.value).toEqual([]);
  });

  it('Elimina una nota', async () => {
    const { f, m, id } = await preparato();
    await m.invia(new CreaNotaCommand(id, 'Via'));
    const r = await m.invia(new EliminaNotaCommand(id, 'via.md'));
    expect(r.ok).toBe(true);
    expect(f.disco.has(CARTELLA + '\\via.md')).toBe(false);
  });
});
