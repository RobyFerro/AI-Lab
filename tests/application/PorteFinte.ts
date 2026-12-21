import type { Progetto } from '../../src/domain/Progetti/Aggregates/Progetto';
import type { Sessione } from '../../src/domain/Sessioni/Aggregates/Sessione';
import { Result } from '../../src/application/Common/Results/Result';
import type { Porte } from '../../src/application/Porte';
import type { SessioneVista } from '../../src/application/Sessioni/SessioneVista';
import { appError, type AppError } from '../../src/application/Common/Errors/AppError';
import type { ConversazioneTrovata } from '../../src/application/Sessioni/ILettoreConversazioni';
import type { Attribuzione } from '../../src/domain/Versioni/Policies/Attribuzione';

export function porteFinte(opzioni: { cartelle?: Record<string, boolean>; avvio?: AppError; file?: string[] } = {}) {
  const preferenze = new Map<string, string>();
  const note = new Map<string, string>();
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
    lettoreHarness: { leggi: async () => ({ voci: [], illeggibili: [] }), anteprima: async () => undefined },
    lettoreGit: { rami: async () => [], ramiRemoti: async () => [], fileLocaliDaCopiare: async () => undefined, radice: async () => undefined, modifiche: async () => [], diff: async () => '', cronologia: async () => [], fileDelCommit: async () => [], statoRamo: async () => undefined, copieDiLavoro: async () => [], ramoBase: async () => undefined, confronta: async () => ({ avantiBase: 0, dietroBase: 0, unito: false, commit: [], modifiche: [], ultimoCommit: null }) },
    scrittoreGit: { aggiungiWorktree: async () => Result.success(undefined), aggiornaDalRemoto: async () => Result.success(undefined), rimuoviWorktree: async () => Result.success(undefined), eliminaRamo: async () => Result.success(undefined), commit: async () => Result.success('abc1234'), push: async () => Result.success(undefined), pull: async () => Result.success(undefined), inizializza: async () => Result.success(true), ripristina: async () => Result.success(undefined) },
    lettoreFile: { elenca: async () => [], leggi: async (p) => { const d = disco.get(p); return d === undefined ? undefined : { testo: d, binario: d.includes(String.fromCharCode(0)), troppoGrande: false, nonUtf8: d.includes(String.fromCharCode(0xfffd)), versione: 'v' + versioni.get(p) }; } },
    scrittoreFile: { scrivi: async (p, t) => { disco.set(p, t); versioni.set(p, (versioni.get(p) ?? 0) + 1); } },
    rilevatoreAgenti: { rileva: () => ({ claude: 'C:\\claude.exe', codex: null, shell: 'C:\\powershell.exe', node: 'C:\\node.exe' }) },
    preparatoreWorktree: { copia: async () => 0, esegui: async () => Result.success(undefined) },
    log: { info: () => undefined },
  };
  return { porte, progetti, sessioni, vivi, avvisi, avvii, notifiche, conversazioni, disco, versioni, note };
}
