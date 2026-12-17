import { describe, expect, it } from 'vitest';
import { creaMediator } from '../../src/application/ApplicationRegistration';
import { AggiungiProgettoCommand } from '../../src/application/Progetti/Commands/AggiungiProgetto/AggiungiProgettoCommand';
import { ElencoProgettiQuery } from '../../src/application/Progetti/Queries/ElencoProgetti/ElencoProgettiQuery';
import { porteFinte } from './PorteFinte';
import { CreaProgettoCommand } from '../../src/application/Progetti/Commands/CreaProgetto/CreaProgettoCommand';
import { normalizzaNomeCartella } from '../../src/domain/Progetti/Policies/NomeCartella';

describe('Progetti', () => {
  it('Senza nome il progetto prende il nome della cartella e sa se è un repository', async () => {
    const f = porteFinte({ cartelle: { 'C:\\repos\\negozio': true } });
    const r = await creaMediator(f.porte).invia(new AggiungiProgettoCommand('C:\\repos\\negozio', '  '));
    expect(r.ok && r.value).toMatchObject({ nome: 'negozio', haGit: true });
  });
  it('Una cartella che non esiste è PRG_002', async () => {
    const r = await creaMediator(porteFinte().porte).invia(new AggiungiProgettoCommand('C:\\nulla', 'x'));
    expect(!r.ok && r.error.code).toBe('PRG_002');
  });
  it('La stessa cartella due volte è PRG_003', async () => {
    const m = creaMediator(porteFinte({ cartelle: { 'C:\\a': false } }).porte);
    await m.invia(new AggiungiProgettoCommand('C:\\a', 'uno'));
    const r = await m.invia(new AggiungiProgettoCommand('C:\\a', 'due'));
    expect(!r.ok && r.error.code).toBe('PRG_003');
  });
  it('L elenco è in ordine di nome', async () => {
    const m = creaMediator(porteFinte({ cartelle: { 'C:\\b': false, 'C:\\a': false } }).porte);
    await m.invia(new AggiungiProgettoCommand('C:\\b', 'Zeta'));
    await m.invia(new AggiungiProgettoCommand('C:\\a', 'alfa'));
    const r = await m.invia(new ElencoProgettiQuery());
    expect(r.ok && r.value.map((p) => p.nome)).toEqual(['alfa', 'Zeta']);
  });
});

describe('Progetto nuovo', () => {
  it('Crea la cartella dentro quella scelta, col repository Git, e la aggiunge', async () => {
    const f = porteFinte({ cartelle: { 'C:\\repos': false } });
    const m = creaMediator(f.porte);
    const r = await m.invia(new CreaProgettoCommand('C:\\repos', 'bottega', '', true));
    if (!r.ok) throw new Error(r.error.message);
    expect([r.value.progetto.nome, r.value.progetto.cartella, r.value.progetto.haGit, r.value.avvisoGit]).toEqual(['bottega', 'C:\\repos\\bottega', true, undefined]);
  });
  it('Rifiuta nomi di cartella non validi su Windows e cartelle che esistono già', async () => {
    const f = porteFinte({ cartelle: { 'C:\\repos': false, 'C:\\repos\\esiste': false } });
    const m = creaMediator(f.porte);
    expect([(await m.invia(new CreaProgettoCommand('C:\\repos', 'a:b', '', false))), (await m.invia(new CreaProgettoCommand('C:\\repos', 'esiste', '', false)))].map((x) => !x.ok && x.error.code)).toEqual(['PRG_010', 'PRG_011']);
    expect([normalizzaNomeCartella(' prova '), normalizzaNomeCartella('CON'), normalizzaNomeCartella('nul.txt'), normalizzaNomeCartella('fine.')]).toEqual(['prova', undefined, undefined, undefined]);
  });
});
