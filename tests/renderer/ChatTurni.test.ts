import { describe, expect, it } from 'vitest';
import type { VoceChatDto } from '../../src/presentation/contracts/api';
import { fileToccati, turniDa } from '../../src/renderer/chatTurni';

type Strumento = Extract<VoceChatDto, { tipo: 'strumento' }>;
const strumento = (id: string, nome: string, altro: Partial<Strumento> = {}): Strumento => ({ tipo: 'strumento', id, nome, sintesi: '', dettaglio: { tipo: 'json', testo: '' }, stato: 'ok', uscita: '', ...altro });
const modifica = (file: string, aggiunte: number, tolte: number) => ({ tipo: 'modifica', file, pezzi: [], aggiunte, tolte, altre: 0 }) as const;
const utente = (id: string, testo: string): VoceChatDto => ({ tipo: 'utente', id, testo });
const dice = (id: string): VoceChatDto => ({ tipo: 'assistente', id, testo: 'ecco', inCorso: false });

describe('Turni della chat', () => {
  it('Gli strumenti di seguito si raccolgono; il testo di Claude li separa', () => {
    const [t] = turniDa([utente('u', 'fai  questo'), strumento('1', 'Read'), strumento('2', 'Read'), strumento('3', 'Grep'), dice('a'), strumento('4', 'Bash', { stato: 'errore' })], true);
    expect(t!.richiesta).toBe('fai questo');
    expect(t!.blocchi.map((b) => b.tipo)).toEqual(['voce', 'lavoro', 'voce', 'lavoro']);
    expect(t!.blocchi[1]).toMatchObject({ conti: [{ categoria: 'letti', n: 2 }, { categoria: 'ricerche', n: 1 }], errori: 0, adesso: undefined });
    expect(t!.blocchi[3]).toMatchObject({ errori: 1 });
  });
  it('Nella vista dettagliata ogni passaggio resta a sé, e un subagent lo resta sempre', () => {
    const agente = strumento('g', 'Agent', { attivita: { tipo: 'agente', stato: 'finito', inSfondo: false, nome: '', descrizione: '', compito: '', ora: '', strumenti: 0, token: 0, durataMs: 0, relazione: '', rif: '', agenti: [] } });
    const voci = [strumento('1', 'Read'), agente, strumento('2', 'Read')];
    expect(turniDa(voci, false)[0]!.blocchi.map((b) => b.tipo)).toEqual(['voce', 'voce', 'voce']);
    expect(turniDa(voci, true)[0]!.blocchi.map((b) => b.tipo)).toEqual(['lavoro', 'voce', 'lavoro']);
  });
  it('Ogni richiesta apre un turno, e la durata si somma se Claude riparte da solo', () => {
    const t = turniDa([utente('u1', 'uno'), dice('a'), { tipo: 'turno', id: 't1', durataMs: 2000 }, dice('b'), { tipo: 'turno', id: 't2', durataMs: 500 }, utente('u2', 'due')], true);
    expect(t.map((x) => [x.id, x.durataMs, x.blocchi.length])).toEqual([['u1', 2500, 3], ['u2', 0, 1]]);
  });
  it('Un file cambiato più volte conta una volta; ciò che è stato rifiutato no', () => {
    const f = fileToccati([
      strumento('1', 'Edit', { dettaglio: modifica('C:\\p\\a.ts', 2, 1) }), strumento('2', 'Edit', { dettaglio: modifica('c:/p/a.ts', 1, 0) }),
      strumento('3', 'Write', { dettaglio: { tipo: 'file', file: 'C:\\p\\b.ts', testo: 'x', nuovo: true, righe: 4 } }), strumento('4', 'Edit', { stato: 'fermato', dettaglio: modifica('C:\\p\\c.ts', 9, 9) }),
    ]);
    expect(f.map((x) => [x.file, x.aggiunte, x.tolte, x.nuovo])).toEqual([['C:\\p\\a.ts', 3, 1, false], ['C:\\p\\b.ts', 4, 0, true]]);
  });
});
