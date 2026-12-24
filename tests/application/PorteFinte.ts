import type { Progetto } from '../../src/domain/Progetti/Aggregates/Progetto';
import type { Sessione } from '../../src/domain/Sessioni/Aggregates/Sessione';
import { Result } from '../../src/application/Common/Results/Result';
import type { Porte } from '../../src/application/Porte';
import type { SessioneVista } from '../../src/application/Sessioni/SessioneVista';
import { appError, type AppError } from '../../src/application/Common/Errors/AppError';
import type { ConversazioneTrovata } from '../../src/application/Sessioni/ILettoreConversazioni';
import type { Attribuzione } from '../../src/domain/Versioni/Policies/Attribuzione';
import type { SceltaEstensione } from '../../src/domain/Estensioni/Repositories/IRepositoryEstensioni';
import type { EstensioneDaAvviare } from '../../src/application/Estensioni/IHostEstensioni';

/** Le estensioni finte: cartella → contenuto di package.json (undefined: manca; stringa: JSON rotto). */
export interface EstensioniFinte { installate: Record<string, unknown>; sviluppo: Record<string, unknown>; principaliMancanti: string[]; versioneApp: string; spento: boolean }

export function porteFinte(opzioni: { cartelle?: Record<string, boolean>; avvio?: AppError; file?: string[] } = {}) {
  const est: EstensioniFinte = { installate: {}, sviluppo: {}, principaliMancanti: [], versioneApp: '0.4.0', spento: false };
  const cartelleSviluppo: string[] = [];
  const scelte = new Map<string, SceltaEstensione>();
  const avviiHost: EstensioneDaAvviare[][] = [];
  const statiHost = new Map<string, { stato: 'attiva' | 'in-attesa' | 'errore'; motivo: string }>();
  const preferenze = new Map<string, string>();
  const note = new Map<string, string>();
  /** Le sessioni di cui sono state buttate le chat a margine. */
  const margineDimenticate: string[] = [];
  const attribuzioni: Attribuzione[] = [];
  const conversazioni: ConversazioneTrovata[] = [];
  const nascoste = new Set<string>();
  const progetti = new Map<string, Progetto>();
  const sessioni = new Map<string, Sessione>();
  const vivi = new Set<string>();
  const avvisi: SessioneVista[] = [];
  const notifiche: boolean[] = [];
  const avvii: { id: string; riprendi: boolean; programma?: string; ambiente?: Readonly<Record<string, string | null>> }[] = [];
  let n = 0;
  const disco = new Map<string, string>();
  const versioni = new Map<string, number>();
  const porte: Porte = {
    repositoryProgetti: {
      elenco: () => [...progetti.values()],
      trova: (id) => progetti.get(id),
      trovaPerCartella: (c) => [...progetti.values()].find((p) => p.cartella.toLowerCase() === c.toLowerCase()),
      salva: (p) => void progetti.set(p.id, p),
      rimuovi: (id) => { progetti.delete(id); for (const [k, s] of sessioni) if (s.istantanea.idProgetto === id) sessioni.delete(k); },
    },
    repositorySessioni: {
      elenco: () => [...sessioni.values()],
      trova: (id) => sessioni.get(id),
      salva: (s) => void sessioni.set(s.id, s),
      rimuovi: (id) => void sessioni.delete(id),
    },
    ispettoreCartelle: {
      cartellaEsistente: (p) => (p in (opzioni.cartelle ?? {}) ? p : undefined),
      eRepositoryGit: (p) => opzioni.cartelle?.[p] ?? false,
      nomeCartella: (p) => p.split(/[\\/]/).pop() ?? p,
      fileEsistente: (p) => (opzioni.file ?? []).includes(p),
    },
    creatoreCartelle: {
      crea: (dove, nome) => { const p = dove + '\\' + nome; if (opzioni.cartelle && p in opzioni.cartelle) return Result.failure(appError('PRG_011', 'x', 'esiste', 'Conflict')); (opzioni.cartelle ??= {})[p] = false; return Result.success(p); },
    },
    lettoreConversazioni: { elenca: async (c) => conversazioni.filter((x) => x.cartella.toLowerCase() === c.toLowerCase()) },
    repositoryConversazioniNascoste: { nascondi: (id) => { nascoste.add(id); }, elenco: () => nascoste },
    repositoryAttribuzioni: {
      registra: (a) => { if (!attribuzioni.some((x) => x.hash === a.hash)) attribuzioni.push(a); },
      perSessioni: (ids) => attribuzioni.filter((a) => ids.includes(a.idSessione)),
    },
    repositoryPreferenze: {
      leggi: () => Object.fromEntries(preferenze),
      imposta: (k, v) => { if (v === '') preferenze.delete(k); else preferenze.set(k, v); },
    },
    avviatoreAgenti: {
      avvia: (s, o) => {
        if (opzioni.avvio) return Result.failure(opzioni.avvio);
        vivi.add(s.id); avvii.push({ id: s.id, riprendi: o.riprendi, ...(o.programma ? { programma: o.programma } : {}), ...(o.ambiente ? { ambiente: o.ambiente } : {}) });
        return Result.success({});
      },
      interrompi: (id) => void vivi.delete(id),
      eVivo: (id) => vivi.has(id),
    },
    avvisiInterfaccia: { sessioneCambiata: (s, notifica) => { avvisi.push(s); notifiche.push(notifica); } },
    generatoreId: { nuovo: () => `id-${++n}` },
    orologio: { adesso: () => '2026-12-15T10:00:00Z' },
    lettoreConsumi: { leggi: async () => undefined, esisteConversazione: async () => undefined },
    noteSessioni: { leggi: (id: string) => note.get(id) ?? '', scrivi: (id: string, t: string) => { if (t) note.set(id, t); else note.delete(id); }, togli: (id: string) => { note.delete(id); } },
    margine: { elenco: () => [], chiedi: () => null, riprova: () => undefined, togliDomanda: () => undefined, rinomina: () => undefined, elimina: () => undefined, letta: () => undefined, dimentica: (id) => void margineDimenticate.push(id), suCambio: () => undefined },
    lettoreHarness: { leggi: async () => ({ voci: [], illeggibili: [] }), anteprima: async () => undefined },
    lettoreGit: { rami: async () => [], ramiRemoti: async () => [], fileLocaliDaCopiare: async () => undefined, radice: async () => undefined, modifiche: async () => [], diff: async () => '', cronologia: async () => [], fileDelCommit: async () => [], statoRamo: async () => undefined, copieDiLavoro: async () => [], ramoBase: async () => undefined, confronta: async () => ({ avantiBase: 0, dietroBase: 0, unito: false, commit: [], modifiche: [], ultimoCommit: null }) },
    scrittoreGit: { aggiungiWorktree: async () => Result.success(undefined), aggiornaDalRemoto: async () => Result.success(undefined), rimuoviWorktree: async () => Result.success(undefined), eliminaRamo: async () => Result.success(undefined), commit: async () => Result.success('abc1234'), push: async () => Result.success(undefined), pull: async () => Result.success(undefined), scarica: async () => Result.success(undefined), cambiaRamo: async () => Result.success(undefined), inizializza: async () => Result.success(true), ripristina: async () => Result.success(undefined) },
    lettoreFile: { elenca: async (c) => [...disco.keys()].filter((k) => k.startsWith(c + '\\') && !k.slice(c.length + 1).includes('\\')).map((k) => ({ nome: k.slice(c.length + 1), cartella: false })), leggi: async (p) => { const d = disco.get(p); return d === undefined ? undefined : { testo: d, binario: d.includes(String.fromCharCode(0)), troppoGrande: false, nonUtf8: d.includes(String.fromCharCode(0xfffd)), versione: 'v' + versioni.get(p) }; } },
    scrittoreFile: {
      scrivi: async (p, t) => { disco.set(p, t); versioni.set(p, (versioni.get(p) ?? 0) + 1); },
      crea: async (p, t) => { if (disco.has(p)) return false; disco.set(p, t); versioni.set(p, 1); return true; },
      elimina: async (p) => { disco.delete(p); versioni.delete(p); },
    },
    rilevatoreAgenti: { rileva: () => ({ claude: 'C:\\claude.exe', codex: null, shell: 'C:\\powershell.exe', node: 'C:\\node.exe' }) },
    preparatoreWorktree: { copia: async () => 0, esegui: async () => Result.success(undefined) },
    log: { info: () => undefined },
    repositoryEstensioni: {
      cartelleSviluppo: () => [...cartelleSviluppo],
      aggiungiSviluppo: (c) => { if (!cartelleSviluppo.includes(c)) cartelleSviluppo.push(c); },
      togliSviluppo: (c) => { const i = cartelleSviluppo.indexOf(c); if (i >= 0) cartelleSviluppo.splice(i, 1); },
      scelte: () => new Map(scelte),
      imposta: (id, s) => void scelte.set(id, s),
      dimentica: (id) => void scelte.delete(id),
    },
    lettoreEstensioni: {
      cartelleInstallate: async () => Object.keys(est.installate),
      cartellaEsistente: async (c) => c in est.installate || c in est.sviluppo,
      leggiManifesto: async (c) => {
        const j = c in est.installate ? est.installate[c] : est.sviluppo[c];
        if (j === undefined) return undefined;
        if (typeof j === 'string') { try { return { json: JSON.parse(j) as unknown }; } catch (e) { return { errore: (e as Error).message }; } }
        return { json: j };
      },
      fileEsistente: async (p) => !est.principaliMancanti.includes(p),
      percorsoPrincipale: (c, m) => c + '\\' + m,
    },
    hostEstensioni: {
      get spento() { return est.spento; },
      get versioneApp() { return est.versioneApp; },
      avvia: (e) => void avviiHost.push([...e]),
      statoDi: (id) => statiHost.get(id),
    },
  };
  return { porte, progetti, sessioni, vivi, avvisi, avvii, notifiche, conversazioni, disco, versioni, note, margineDimenticate, est, cartelleSviluppo, scelte, avviiHost, statiHost };
}
