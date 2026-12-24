import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ChatAMargine } from '../../../src/application/Sessioni/IMargine';
import { ArchivioMargineFile } from '../../../src/infrastructure/Sessioni/ArchivioMargineFile';

const chat: ChatAMargine = {
  id: 'c1', titolo: 'Perché «SQLite»?', creataIl: '2026-12-24T10:00:00.000Z', aggiornataIl: '2026-12-24T10:01:00.000Z', daLeggere: true,
  domande: [{ id: 'd1', domanda: 'Perché?', risposta: '**Così**\n\n`a`', stato: 'fatto', esito: '', motivo: '', sintetica: false }, { id: 'd2', domanda: 'E poi?', risposta: '', stato: 'errore', esito: 'tempo', motivo: '', sintetica: false }],
};

describe('Archivio delle chat a margine', () => {
  let cartella = '';
  beforeEach(() => { cartella = mkdtempSync(join(tmpdir(), 'margine-')); });
  afterEach(() => rmSync(cartella, { recursive: true, force: true }));
  const scritto = (testo: string) => writeFileSync(join(cartella, 's1.json'), testo, 'utf8');

  it('Ciò che si scrive si rilegge, da un altro avvio', () => {
    new ArchivioMargineFile(join(cartella, 'nuova')).scrivi('s1', [chat]);
    expect(new ArchivioMargineFile(join(cartella, 'nuova')).leggi('s1')).toEqual([chat]);
    expect(readdirSync(join(cartella, 'nuova'))).toEqual(['s1.json']);
  });

  it('Senza chat non resta nessun file', () => {
    const a = new ArchivioMargineFile(cartella);
    a.scrivi('s1', [chat]);
    a.scrivi('s1', []);
    expect(existsSync(join(cartella, 's1.json'))).toBe(false);
    a.scrivi('s1', [chat]);
    a.togli('s1');
    expect(a.leggi('s1')).toEqual([]);
  });

  it('Un file rotto vale come vuoto', () => {
    const a = new ArchivioMargineFile(cartella);
    for (const x of ['', '{"chat": [', 'null', '[]', '{"chat": 3}']) { scritto(x); expect(a.leggi('s1')).toEqual([]); }
  });

  it('Di un file scritto a mano si tiene ciò che si capisce', () => {
    scritto(JSON.stringify({ chat: [
      chat,
      { titolo: 'senza id', domande: chat.domande },
      { id: 'vuota', titolo: 'x', domande: [] },
      { id: 'c2', domande: [{ id: 'd', domanda: 'Solo la domanda' }, { id: 'e' }, 7] },
    ] }));
    expect(new ArchivioMargineFile(cartella).leggi('s1')).toEqual([
      chat,
      { id: 'c2', titolo: 'Solo la domanda', creataIl: '', aggiornataIl: '', daLeggere: false, domande: [{ id: 'd', domanda: 'Solo la domanda', risposta: '', stato: 'errore', esito: 'interrotta', motivo: '', sintetica: false }] },
    ]);
  });

  it('Id ripetuti e date inventate non arrivano all’interfaccia', () => {
    const doppia = { ...chat, domande: [chat.domande[0], { ...chat.domande[0], domanda: 'copiata' }, chat.domande[1]] };
    scritto(JSON.stringify({ chat: [{ ...doppia, creataIl: 'ieri' }, { ...chat, titolo: 'copiata' }] }));
    expect(new ArchivioMargineFile(cartella).leggi('s1')).toEqual([{ ...chat, creataIl: '' }]);
  });

  it('Un file che c’è ma non si lascia leggere non vale come vuoto: chi lo chiede deve saperlo', () => {
    mkdirSync(join(cartella, 's1.json'));
    expect(() => new ArchivioMargineFile(cartella).leggi('s1')).toThrow();
  });

  it('Un id che non è di una sessione non diventa un percorso', () => {
    const a = new ArchivioMargineFile(join(cartella, 'margine'));
    a.scrivi('../fuori', [chat]);
    a.togli('../fuori');
    expect(a.leggi('../fuori')).toEqual([]);
    expect(readdirSync(cartella)).toEqual([]);
  });
});
