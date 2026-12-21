import { describe, expect, it } from 'vitest';
import { nomeDaMessaggio } from '../../src/domain/Sessioni/Policies/NomeAutomatico';
import { Sessione } from '../../src/domain/Sessioni/Aggregates/Sessione';

const nuova = (nomeAutomatico: boolean) => Sessione.nuova({ id: 's1', idProgetto: 'p1', nome: 'Nuova sessione', agente: 'claude', cartella: 'C:/p', idConversazione: 'c1', modello: '', argomenti: '', creataIl: '2026-12-21T08:00:00Z', ...(nomeAutomatico ? { nomeAutomatico: true } : {}) });

describe('Nome della sessione dal primo messaggio', () => {
  it('La prima riga con del testo, senza file citati, tagliata a una parola intera', () => {
    expect(nomeDaMessaggio('  Sistema il login  \ncon calma')).toBe('Sistema il login');
    expect(nomeDaMessaggio('\n\n@src/app.ts @"C:/cartella con spazi/a.md"\nGuarda questi due file')).toBe('Guarda questi due file');
    expect(nomeDaMessaggio('Riscrivi la pagina degli ordini mantenendo i filtri e la paginazione lato server')).toBe('Riscrivi la pagina degli ordini mantenendo i…');
    expect(nomeDaMessaggio('/compact riassumi')).toBeUndefined();
    expect(nomeDaMessaggio('  ... ')).toBeUndefined();
  });

  it('Solo una sessione creata senza nome lo prende, e una volta sola; rinominarla a mano lo fissa', () => {
    const s = nuova(true);
    expect(s.nominaDalMessaggio('/model sonnet')).toBe(false);
    expect(s.nominaDalMessaggio('Prepara il rilascio')).toBe(true);
    expect(s.istantanea.nome).toBe('Prepara il rilascio');
    expect(s.nominaDalMessaggio('Altro')).toBe(false);
    const r = nuova(true);
    r.rinomina('Scelto da me');
    expect(r.nominaDalMessaggio('Prepara il rilascio')).toBe(false);
    expect(nuova(false).nominaDalMessaggio('Prepara il rilascio')).toBe(false);
  });
});
