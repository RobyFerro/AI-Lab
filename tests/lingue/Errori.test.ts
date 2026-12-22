import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import i18next from 'i18next';
import { describe, expect, it } from 'vitest';
import type { AppError } from '../../src/application/Common/Errors/AppError';
import { AmbienteErrors } from '../../src/application/Ambiente/AmbienteErrors';
import { FileErrors } from '../../src/application/File/FileErrors';
import { EstensioniErrors } from '../../src/application/Estensioni/EstensioniErrors';
import { leggiManifesto } from '../../src/domain/Estensioni/Policies/Manifesto';
import { HarnessErrors } from '../../src/application/Harness/HarnessErrors';
import { PreferenzeErrors } from '../../src/application/Preferenze/PreferenzeErrors';
import { ProgettiErrors } from '../../src/application/Progetti/ProgettiErrors';
import { MotiviAvvio, SessioniErrors } from '../../src/application/Sessioni/SessioniErrors';
import { MotiviCopiaNonRimovibile, OperazioniGit, UsciteGit, VersioniErrors } from '../../src/application/Versioni/VersioniErrors';
import { normalizzaAmbiente } from '../../src/domain/Ambiente/Policies/OpzioniClaude';
import { validaPreferenza, type ChiavePreferenza } from '../../src/domain/Preferenze/Policies/Preferenze';
import { testoCodificato } from '../../src/domain/Shared/TestoCodificato';
import { AREA_PREDEFINITA, RIFERIMENTO, RISORSE } from '../../src/presentation/contracts/lingue/lingue';
import { erroreTradotto, testoTradotto, type Traduttore } from '../../src/presentation/lingua/Testi';

function traduttore(lingua: string): Traduttore {
  const i = i18next.createInstance();
  void i.init({ resources: RISORSE, lng: lingua, fallbackLng: RIFERIMENTO, defaultNS: AREA_PREDEFINITA, ns: Object.keys(RISORSE[RIFERIMENTO] ?? {}), initAsync: false, interpolation: { escapeValue: false }, returnNull: false });
  return (k, p) => i.t(k, p as never) as string;
}
const it_ = traduttore('it'), en = traduttore('en');

const motivoAmbiente = (x: unknown) => { const r = normalizzaAmbiente(x); if (r.ok) throw new Error('doveva fallire'); return r; };
const motivoPreferenza = (k: ChiavePreferenza, v: string) => { const r = validaPreferenza(k, v); if (r.ok) throw new Error('doveva fallire'); return r.motivo; };

const motivoManifesto = (x: unknown) => { const r = leggiManifesto(x); if (r.ok) throw new Error('doveva fallire'); return r.motivo; };
const manifestoBase = { name: 'a', publisher: 'b', version: '1.0.0', engines: { ailab: '^0.4.0' }, main: 'x.js' };

const errori: AppError[] = [
  ...[{ X: 1 }, [], { ADE_X: '1' }, { CLAUDE_CONFIG_DIR: 'x' }, { CLAUDE_CODE_SIMPLE: '1' }, { MIA_API_KEY: 'x' }, { A: '1', a: '2' }, { A: 3 }, { A: 'x\ny' },
    { MAX_THINKING_TOKENS: 'x' }, { CLAUDE_AUTOCOMPACT_PCT_OVERRIDE: '0' }, { CLAUDE_AUTOCOMPACT_PCT_OVERRIDE: '101' }, { CLAUDE_CODE_EFFORT_LEVEL: 'x' },
    { CLAUDE_CODE_DISABLE_THINKING: 'x' }, { DISABLE_TELEMETRY: '0x' }, { '1A': 'x' }, Object.fromEntries(Array.from({ length: 101 }, (_, n) => [`V${n}`, '1']))]
    .map((x) => { const r = motivoAmbiente(x); return AmbienteErrors.ValoreNonValido(r.nome, r.motivo); }),
  FileErrors.PercorsoNonValido('a.txt'), FileErrors.NonTrovato('a.txt'), FileErrors.NonModificabile('a.txt'), FileErrors.CambiatoSulDisco('a.txt'), FileErrors.ScritturaFallita('a.txt', 'EPERM'),
  EstensioniErrors.ManifestoAssente('C:\\e'), EstensioniErrors.ManifestoIlleggibile('C:\\e', 'Unexpected token'), EstensioniErrors.Incompatibile('A', '^0.5.0', '0.4.0'),
  EstensioniErrors.PrincipaleAssente('A', 'x.js'), EstensioniErrors.GiaPresente('b.a', 'C:\\e'), EstensioniErrors.NonTrovata('b.a'), EstensioniErrors.NonTogliibile('A'), EstensioniErrors.CartellaInesistente('C:\\e'),
  ...[[], { ...manifestoBase, name: 'A' }, { ...manifestoBase, publisher: '' }, { ...manifestoBase, version: '1' }, { ...manifestoBase, engines: {} }, { ...manifestoBase, main: '..\\x.js' },
    { ...manifestoBase, displayName: '' }, { ...manifestoBase, description: 3 }, { ...manifestoBase, activationEvents: 3 }, { ...manifestoBase, activationEvents: ['onView:x'] }, { ...manifestoBase, contributes: 3 },
    { ...manifestoBase, contributes: { commands: 3 } }, { ...manifestoBase, contributes: { commands: [{ command: 'z.x', title: 'X' }] } }, { ...manifestoBase, contributes: { commands: [{ command: 'a.x', title: '' }] } },
    { ...manifestoBase, contributes: { commands: [{ command: 'a.x', title: 'X', category: 'c'.repeat(41) }] } }, { ...manifestoBase, contributes: { commands: [{ command: 'a.x', title: 'X' }, { command: 'a.x', title: 'Y' }] } }]
    .map((x) => EstensioniErrors.ManifestoNonValido('a', motivoManifesto(x))),
  HarnessErrors.AgenteSenzaHarness('shell'), HarnessErrors.FileNonDelHarness('C:\\x'),
  PreferenzeErrors.ChiaveSconosciuta('x'), PreferenzeErrors.ProgrammaNonTrovato('C:\\a.exe'),
  ...([['notifiche', 'forse'], ['terminale.peso', 'x'], ['terminale.dimensione', '99'], ['percorso.claude', 'a.exe'], ['percorso.claude', 'C:\\a.txt'], ['lingua', 'xx1'], ['terminale.carattere', '"x"']] as [ChiavePreferenza, string][])
    .map(([k, v]) => PreferenzeErrors.ValoreNonValido(motivoPreferenza(k, v))),
  ProgettiErrors.NomeNonValido(), ProgettiErrors.CartellaInesistente('C:\\p'), ProgettiErrors.CartellaGiaAggiunta('p'), ProgettiErrors.ProgettoNonTrovato('1'), ProgettiErrors.ModelloNonValido('m'),
  ProgettiErrors.ComandoNonValido(), ProgettiErrors.NoteTroppoLunghe(), ProgettiErrors.SessioniVive('p', 1), ProgettiErrors.SessioniVive('p', 3), ProgettiErrors.NomeCartellaNonValido('a:b'),
  ProgettiErrors.CartellaGiaEsistente('C:\\p'), ProgettiErrors.CreazioneFallita('C:\\p', 'EACCES'), ProgettiErrors.AgenteNonValido('x'),
  SessioniErrors.NomeNonValido(), SessioniErrors.AgenteSconosciuto('x'), SessioniErrors.SessioneNonTrovata('1'), SessioniErrors.AvvioFallito('claude', MotiviAvvio.nonNelPath()),
  SessioniErrors.AvvioFallito('codex', MotiviAvvio.codexAssente()), SessioniErrors.AvvioFallito('node', MotiviAvvio.nodeAssente()), SessioniErrors.AvvioFallito('claude', 'spawn EACCES'),
  SessioniErrors.CartellaFuoriProgetto('C:\\x', 'p'), SessioniErrors.ArgomentiNonValidi(), SessioniErrors.SessioneViva('s'), SessioniErrors.CartellaSparita('C:\\x'),
  SessioniErrors.ConversazioneGiaInAde('s'), SessioniErrors.ConversazioneNonTrovata(), SessioniErrors.ConversazioneNonDisponibile('s'),
  VersioniErrors.NomeWorktreeNonValido(), VersioniErrors.SenzaGit('p'), VersioniErrors.CopiaNonTrovata('C:\\x'),
  ...Object.values(OperazioniGit).map((o) => VersioniErrors.GitFallito(o('ade/x'), ' fatal: nope \n')),
  VersioniErrors.GitFallito(OperazioniGit.pull(), UsciteGit.senzaRemoto()), VersioniErrors.GitFallito(OperazioniGit.aggiornaRamo(), UsciteGit.senzaRisposta(30)),
  VersioniErrors.GitFallito(OperazioniGit.scarica(), UsciteGit.nessunRemoto()), VersioniErrors.RamoNonTrovato('ade/x'),
  VersioniErrors.CopiaNonRimovibile(MotiviCopiaNonRimovibile.principale()), VersioniErrors.CopiaNonRimovibile(MotiviCopiaNonRimovibile.sessioniVive(['a', 'b'])),
  VersioniErrors.CopiaNonRimovibile(MotiviCopiaNonRimovibile.modifiche(1)), VersioniErrors.CopiaNonRimovibile(MotiviCopiaNonRimovibile.modifiche(4)),
  VersioniErrors.MessaggioVuoto(), VersioniErrors.NessunFile(), VersioniErrors.PercorsoNonValido('../x'), VersioniErrors.SenzaCopia('C:\\x'), VersioniErrors.RamoNonValido('a..b'),
  VersioniErrors.PreparazioneFallita('npm ci', 'npm ERR'),
];

describe('Errori nelle lingue', () => {
  it('Ogni codice di ERROR_CODES.md ha una voce nell area errori, e viceversa', () => {
    const registro = [...readFileSync(join(resolve(import.meta.dirname, '../..'), 'ERROR_CODES.md'), 'utf8').matchAll(/^\| ([A-Z]{3}_\d{3}) \|/gm)].map((m) => m[1]!);
    expect(Object.keys(RISORSE[RIFERIMENTO]!['errori']!).sort()).toEqual([...registro].sort());
  });

  it('In italiano i cataloghi riproducono esattamente messaggi e descrizioni scritti nel codice', () => {
    const diversi = errori.map((e) => ({ e, d: erroreTradotto(it_, e) }))
      .filter(({ e, d }) => d.messaggio !== e.message || d.descrizione !== e.description)
      .map(({ e, d }) => `${e.code}: «${d.messaggio}» / «${d.descrizione}» invece di «${e.message}» / «${e.description}»`);
    expect(diversi).toEqual([]);
  });

  it('In inglese ogni errore ha un testo suo, senza parametri lasciati vuoti', () => {
    for (const e of errori) {
      const d = erroreTradotto(en, e);
      expect(d.messaggio, e.code).not.toBe(e.message);
      expect(d.messaggio, e.code).not.toMatch(/{{|undefined/);
    }
    expect(erroreTradotto(en, ProgettiErrors.SessioniVive('p', 3)).messaggio).toBe('The project “p” has 3 open sessions: stop them before removing the project.');
    expect(erroreTradotto(en, VersioniErrors.GitFallito(OperazioniGit.eliminaRamo('ade/x'), 'fatal')).messaggio).toBe('Git couldn’t delete the branch ade/x.');
  });

  it('Un codice senza traduzione lascia il testo del codice', () => {
    expect(testoTradotto(en, testoCodificato('nessuno.cosi', 'testo italiano'))).toBe('testo italiano');
    expect(testoTradotto(en, testoCodificato('harness.righe', '3 righe', { count: 3 }))).toBe('3 lines');
    expect(testoTradotto(it_, testoCodificato('harness.righe', '1 righe', { count: 1 }))).toBe('1 righe');
  });
});
