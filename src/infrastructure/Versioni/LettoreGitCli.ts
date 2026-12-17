import { execFile } from 'node:child_process';
import { appendFileSync, existsSync, watch, type FSWatcher } from 'node:fs';
import { join, normalize, sep } from 'node:path';
import type { CommitLog, Confronto, CopiaDiLavoro, ILettoreGit, ModificaFile, ModificaStato, StatoRamo } from '../../application/Versioni/ILettoreGit';

type Esito = { codice: number; uscita: string; errori: string };

// Le letture identiche già in corso (stessa cartella, stessi argomenti) condividono il risultato:
// all'avvio più parti dell'interfaccia chiedono le stesse cose nello stesso momento.
const lettureInCorso = new Map<string, Promise<Esito>>();
const SEPARATORE = String.fromCharCode(0);

/*
 * Cache delle letture. Un risultato vale finché non cambia niente di ciò da cui dipende. Le dipendenze di una cartella
 * sono tre «chiavi», ciascuna con la sua generazione:
 * - la copia di lavoro (la sua radice): file modificati, aggiunti, tolti — ma non quelli che git ignora, e non quelli
 *   dentro un worktree annidato (Claude Code li crea in .claude/worktrees), che contano per quel worktree;
 * - la cartella git comune: riferimenti, HEAD e indice del repository principale, packed-refs;
 * - per un worktree, la sua cartella in .git/worktrees/<nome> (il suo HEAD e il suo indice).
 * Gli eventi arrivano da fs.watch ricorsivo. Non contano gli oggetti (si scrivono sempre insieme a un riferimento o
 * all'indice) né i file .lock (se il comando va a buon fine segue la rinomina del file vero).
 * In più: ogni comando che scrive passato da gitEsito fa salire l'epoca (vale subito, senza aspettare il disco); al
 * massimo VITA_MASSIMA, come rete di sicurezza per gli eventi persi; una cartella che non si può sorvegliare non usa
 * la cache. Le letture girano con GIT_OPTIONAL_LOCKS=0: git status non riscrive l'indice e non invalida sé stesso.
 */
const VITA_MASSIMA = 60_000;
const MASSIMO_RICORDATE = 600;
let epoca = 0;
const generazioni = new Map<string, number>();
const sale = (k: string) => generazioni.set(k, (generazioni.get(k) ?? 0) + 1);
/** Radici delle copie di lavoro note, e i percorsi cambiati da verificare con git check-ignore. */
const radici = new Map<string, { attiva: boolean; sospesi: Set<string>; verifica?: Promise<void> }>();
const comuni = new Set<string>();
const sorvegliate = new Map<string, FSWatcher | null>();
const cartelleDa = new Map<string, Promise<string[] | null>>();
const ricordate = new Map<string, { impronta: string; quando: number; esito: Esito }>();
const minuscolo = (p: string) => normalize(p).replace(/[\\/]+$/, '').toLowerCase();

/** Dove va un evento del disco: la chiave da far salire, o null se non conta. */
function classifica(assoluto: string): { chiave: string; radice?: string } | null {
  const p = minuscolo(assoluto);
  if (p.endsWith('.lock')) return null;
  for (const c of comuni) {
    if (p !== c && !p.startsWith(c + sep)) continue;
    const rel = p.slice(c.length + 1);
    if (rel === 'objects' || rel.startsWith('objects' + sep)) return null;
    const m = /^worktrees[\\/]([^\\/]+)/.exec(rel);
    return { chiave: m ? c + sep + 'worktrees' + sep + m[1] : c };
  }
  let migliore: string | undefined;
  for (const r of radici.keys()) if (p.startsWith(r + sep) && (!migliore || r.length > migliore.length)) migliore = r;
  return migliore ? { chiave: migliore, radice: p.slice(migliore.length + 1) } : null;
}

function sorveglia(cartella: string): boolean {
  const k = minuscolo(cartella);
  if (sorvegliate.has(k)) return sorvegliate.get(k) !== null;
  try {
    const w = watch(cartella, { recursive: true, persistent: false }, (_ev, nome) => {
      // Senza nome (troppi eventi insieme): non si sa cosa è cambiato, si butta tutto.
      if (!nome) { epoca++; return; }
      const dove = classifica(join(cartella, String(nome)));
      if (!dove) return;
      if (dove.radice !== undefined) radici.get(dove.chiave)?.sospesi.add(dove.radice.replace(/\\/g, '/'));
      else sale(dove.chiave);
    });
    w.on('error', () => { sorvegliate.set(k, null); w.close(); epoca++; });
    sorvegliate.set(k, w);
    return true;
  } catch { sorvegliate.set(k, null); return false; }
}

/** Le chiavi da cui dipendono le letture fatte in questa cartella; null se non è un repository (niente cache). */
function dipendenze(cartella: string): Promise<string[] | null> {
  const k = minuscolo(cartella);
  let p = cartelleDa.get(k);
  if (!p) {
    p = esegui(cartella, ['rev-parse', '--path-format=absolute', '--show-toplevel', '--git-common-dir', '--git-dir'], true).then((r) => {
      const [radice, comune, propria] = r.codice === 0 ? r.uscita.split(/\r?\n/).map((x) => x.trim()).filter(Boolean) : [];
      if (!radice || !comune || !propria) { cartelleDa.delete(k); return null; }
      const [R, C, P] = [minuscolo(radice), minuscolo(comune), minuscolo(propria)];
      if (!radici.has(R)) radici.set(R, { attiva: true, sospesi: new Set() });
      comuni.add(C);
      const ok = sorveglia(radice) && (C.startsWith(R + sep) || sorveglia(comune));
      if (!ok) radici.get(R)!.attiva = false;
      return P === C ? [R, C] : [R, C, P];
    });
    cartelleDa.set(k, p);
  }
  return p;
}

/** Prima di confrontare, i file cambiati nella copia si passano a git check-ignore: se sono tutti ignorati, non conta. */
async function verificaSospesi(radice: string): Promise<void> {
  const r = radici.get(radice);
  if (!r) return;
  // Finché ci sono verifiche in corso o file nuovi da verificare: un evento arrivato durante una verifica conta subito.
  while (r.verifica || r.sospesi.size) { if (r.verifica) await r.verifica; else await avviaVerifica(radice, r); }
}

function avviaVerifica(radice: string, r: { sospesi: Set<string>; verifica?: Promise<void> }): Promise<void> {
  const percorsi = [...r.sospesi]; r.sospesi.clear();
  r.verifica = (async () => {
    const ignorati = await new Promise<Set<string>>((ok) => {
      const c = execFile('git', ['check-ignore', '-z', '--stdin'], { cwd: radice, windowsHide: true, maxBuffer: 8 * 1024 * 1024 }, (_e, stdout) => ok(new Set(String(stdout).split('\0').filter(Boolean).map((x) => x.toLowerCase()))));
      c.stdin?.end(percorsi.join('\0') + '\0');
    });
    // Basta un file non ignorato (o una cartella: «bin/» non combacia con una cartella già cancellata) per contare.
    if (percorsi.some((x) => !ignorati.has(x))) sale(radice);
  })().finally(() => { r.verifica = undefined; });
  return r.verifica;
}

async function impronta(chiavi: string[] | null): Promise<string | null> {
  if (!chiavi) return null;
  const radice = radici.get(chiavi[0]!);
  if (!radice?.attiva) return null;
  await verificaSospesi(chiavi[0]!);
  return epoca + ':' + chiavi.map((c) => generazioni.get(c) ?? 0).join('.');
}

/** Lettura con cache: stesso esito finché nulla di ciò da cui dipende è cambiato. */
export async function leggi(cartella: string, argomenti: string[]): Promise<Esito> {
  const chiave = cartella + SEPARATORE + argomenti.join(SEPARATORE);
  const imp = await impronta(await dipendenze(cartella));
  const r = imp ? ricordate.get(chiave) : undefined;
  if (r && r.impronta === imp && Date.now() - r.quando < VITA_MASSIMA) { if (fileMisura) appendFileSync(fileMisura, JSON.stringify({ t: Date.now(), ms: 0, cache: true, a: argomenti.slice(0, 2).join(' ') }) + '\n'); return r.esito; }
  const gia = lettureInCorso.get(chiave);
  if (gia) return gia;
  const quando = Date.now();
  const p = esegui(cartella, argomenti, true).then((e) => {
    // Si ricorda con l'impronta presa prima di partire: se intanto è cambiato qualcosa, la prossima lettura non la usa.
    if (imp && lettureInCorso.get(chiave) === p) {
      ricordate.delete(chiave);
      ricordate.set(chiave, { impronta: imp, quando, esito: e });
      if (ricordate.size > MASSIMO_RICORDATE) ricordate.delete(ricordate.keys().next().value!);
    }
    return e;
  }).finally(() => { if (lettureInCorso.get(chiave) === p) lettureInCorso.delete(chiave); });
  lettureInCorso.set(chiave, p);
  return p;
}

/** Esegue git in sola lettura e restituisce lo stdout, o undefined se git fallisce (cartella senza repository, git assente). */
export async function git(cartella: string, argomenti: string[]): Promise<string | undefined> {
  const r = await leggi(cartella, argomenti);
  return r.codice === 0 ? r.uscita : undefined;
}

/** Dimentica tutte le letture ricordate (per esempio quando l'utente torna sulla finestra). */
export function dimenticaLettureGit(): void { epoca++; ricordate.clear(); lettureInCorso.clear(); }

// Al massimo questi processi git insieme: con 32 si rallentavano a vicenda (fino a 1 s ciascuno),
// con 6 si mettevano in fila; 12 tiene il parallelismo senza l'ingorgo.
const MASSIMO_INSIEME = 12;
let attivi = 0;
const inAttesa: (() => void)[] = [];
function turno(): Promise<void> {
  if (attivi < MASSIMO_INSIEME) { attivi++; return Promise.resolve(); }
  return new Promise((ok) => inAttesa.push(() => { attivi++; ok(); }));
}
function fine(): void {
  attivi--;
  inAttesa.shift()?.();
}

// Misura facoltativa (ADE_MISURA_GIT=<file>): una riga per chiamata, con quante ne giravano insieme.
const fileMisura = process.env.ADE_MISURA_GIT;
let inCorso = 0;

/**
 * Come git(), ma restituisce anche il codice d'uscita e lo stderr: è la via dei comandi che scrivono.
 * Finito il comando, le letture ancora in corso non si condividono più: potrebbero dare lo stato di prima.
 */
export async function gitEsito(cartella: string, argomenti: string[]): Promise<Esito> {
  epoca++;
  try { return await esegui(cartella, argomenti, false); } finally { dimenticaLettureGit(); }
}

async function esegui(cartella: string, argomenti: string[], lettura: boolean): Promise<Esito> {
  await turno();
  const inizio = Date.now();
  inCorso++;
  const insieme = inCorso;
  return new Promise((ok) => {
    execFile('git', ['-c', 'core.quotepath=off', ...argomenti], { cwd: cartella, windowsHide: true, maxBuffer: 32 * 1024 * 1024, env: lettura ? { ...process.env, GIT_OPTIONAL_LOCKS: '0' } : process.env }, (errore, stdout, stderr) => {
      const codice = errore ? (typeof (errore as { code?: unknown }).code === 'number' ? (errore as { code: number }).code : 1) : 0;
      inCorso--;
      fine();
      if (fileMisura) appendFileSync(fileMisura, JSON.stringify({ t: inizio, ms: Date.now() - inizio, insieme, scrive: !lettura, a: argomenti.slice(0, 2).join(' ') }) + '\n');
      ok({ codice, uscita: String(stdout), errori: String(stderr) });
    });
  });
}

/** «git diff --numstat» più i file non tracciati: le modifiche non ancora in un commit. */
export function leggiModifiche(numstat: string, nonTracciati: string): ModificaFile[] {
  const out: ModificaFile[] = [];
  for (const r of numstat.split(/\r?\n/)) {
    const m = /^(-|\d+)\t(-|\d+)\t(.+)$/.exec(r);
    if (m) out.push({ percorso: m[3]!, aggiunte: m[1] === '-' ? null : Number(m[1]), rimozioni: m[2] === '-' ? null : Number(m[2]), nuovo: false });
  }
  for (const r of nonTracciati.split(/\r?\n/)) if (r.trim()) out.push({ percorso: r.trim(), aggiunte: null, rimozioni: null, nuovo: true });
  return out;
}

/** Traduce l'uscita di «git worktree list --porcelain». La prima voce è il repository principale. */
export function leggiWorktreePorcelain(testo: string): CopiaDiLavoro[] {
  const copie: CopiaDiLavoro[] = [];
  for (const blocco of testo.split(/\r?\n\r?\n/)) {
    const righe = blocco.split(/\r?\n/);
    const percorso = righe.find((r) => r.startsWith('worktree '))?.slice(9);
    if (!percorso) continue;
    const ramo = righe.find((r) => r.startsWith('branch '))?.slice(7).replace(/^refs\/heads\//, '') ?? (righe.includes('detached') ? '(nessun ramo)' : '');
    copie.push({ percorso: normalize(percorso), ramo, principale: copie.length === 0 });
  }
  return copie;
}

/** «git status --porcelain=v1 -z» con i numeri di «git diff HEAD --numstat -z». */
export function leggiStato(porcelain: string, numstat: string): ModificaStato[] {
  const numeri = new Map<string, { a: number | null; r: number | null }>();
  const ns = numstat.split('\0');
  for (let i = 0; i < ns.length; i++) {
    const m = /^(-|\d+)\t(-|\d+)\t(.*)$/.exec(ns[i]!);
    if (!m) continue;
    let percorso = m[3]!;
    if (percorso === '') { i += 2; percorso = ns[i] ?? ''; }
    numeri.set(percorso, { a: m[1] === '-' ? null : Number(m[1]), r: m[2] === '-' ? null : Number(m[2]) });
  }
  const out: ModificaStato[] = [];
  const voci = porcelain.split('\0');
  for (let i = 0; i < voci.length; i++) {
    const v = voci[i]!;
    if (v.length < 4) continue;
    const xy = v.slice(0, 2);
    const percorso = v.slice(3);
    if (xy[0] === 'R' || xy[0] === 'C') i++;
    const stato: ModificaStato['stato'] = xy === '??' ? 'U' : xy.includes('D') ? 'D' : xy.includes('A') ? 'A' : xy.includes('R') ? 'R' : 'M';
    const n = numeri.get(percorso);
    out.push({ percorso, stato, aggiunte: n?.a ?? null, rimozioni: n?.r ?? null, nuovo: stato === 'U' });
  }
  return out;
}

export class LettoreGitCli implements ILettoreGit {
  async radice(cartella: string): Promise<string | undefined> {
    const r = (await git(cartella, ['rev-parse', '--show-toplevel']))?.trim();
    return r ? normalize(r) : undefined;
  }

  async modifiche(radice: string): Promise<ModificaStato[]> {
    const [st, ns] = await Promise.all([git(radice, ['status', '--porcelain=v1', '-z', '--untracked-files=all']), git(radice, ['diff', 'HEAD', '--numstat', '-z'])]);
    return leggiStato(st ?? '', ns ?? '');
  }

  async diff(cartella: string, percorso: string): Promise<string> {
    const tracciato = (await leggi(cartella, ['ls-files', '--error-unmatch', '--', percorso])).codice === 0;
    if (tracciato) return (await git(cartella, ['diff', 'HEAD', '--', percorso])) ?? '';
    const r = await leggi(cartella, ['diff', '--no-index', '--', '/dev/null', percorso]);
    return r.uscita;
  }

  async cronologia(radice: string, limite: number, tutti = false): Promise<CommitLog[]> {
    const quali = tutti ? ['--branches', '--remotes', '--tags', 'HEAD'] : [];
    const [log, nonInviati] = await Promise.all([
      git(radice, ['log', '--topo-order', '--decorate=short', `-n${limite}`, '--format=%H%x1f%h%x1f%s%x1f%an%x1f%cI%x1f%D%x1f%P%x1e', ...quali]),
      git(radice, ['rev-list', '@{u}..HEAD']),
    ]);
    const daInviare = new Set((nonInviati ?? '').split(/\r?\n/).filter(Boolean));
    return (log ?? '').split('\x1e').map((r) => r.trim()).filter(Boolean).map((r) => {
      const [hash, hashCorto, titolo, autore, data, rif, genitori] = r.split('\x1f');
      return { hash: hash!, hashCorto: hashCorto!, titolo: titolo ?? '', autore: autore ?? '', data: data ?? '', riferimenti: (rif ?? '').split(', ').map((x) => x.replace(/^HEAD -> /, '')).filter((x) => x && x !== 'HEAD'), nonInviato: daInviare.has(hash!), genitori: (genitori ?? '').split(' ').filter(Boolean) };
    });
  }

  async fileLocaliDaCopiare(repo: string): Promise<string[] | undefined> {
    if (!existsSync(join(repo, '.worktreeinclude'))) return undefined;
    // Stessa sintassi di .gitignore: git elenca i file non versionati che quelle regole prendono.
    const r = await gitEsito(repo, ['ls-files', '--others', '--ignored', '--exclude-from=.worktreeinclude']);
    return r.codice === 0 ? r.uscita.split(/\r?\n/).filter(Boolean) : [];
  }

  async fileDelCommit(radice: string, hash: string): Promise<ModificaFile[]> {
    const ns = await git(radice, ['show', '--numstat', '--format=', hash]);
    return leggiModifiche(ns ?? '', '');
  }

  async statoRamo(cartella: string): Promise<StatoRamo | undefined> {
    const uscita = await git(cartella, ['status', '--porcelain=v2', '--branch', '--untracked-files=no']);
    if (uscita === undefined) return undefined;
    let ramo = '', avanti = 0, indietro = 0, haRemoto = false;
    for (const r of uscita.split(/\r?\n/)) {
      if (r.startsWith('# branch.head ')) ramo = r.slice(14) === '(detached)' ? '(nessun ramo)' : r.slice(14);
      if (r.startsWith('# branch.upstream ')) haRemoto = true;
      const m = /^# branch\.ab \+(\d+) -(\d+)/.exec(r);
      if (m) { avanti = Number(m[1]); indietro = Number(m[2]); }
    }
    return { ramo, avanti, indietro, haRemoto };
  }

  async rami(cartella: string): Promise<string[]> {
    const r = await git(cartella, ['for-each-ref', '--format=%(refname:short)', '--sort=refname', 'refs/heads']);
    return (r ?? '').split('\n').map((x) => x.trim()).filter(Boolean);
  }

  async ramiRemoti(cartella: string): Promise<string[]> {
    const r = await git(cartella, ['for-each-ref', '--format=%(refname:short)', '--sort=refname', 'refs/remotes/origin']);
    return (r ?? '').split('\n').map((x) => x.trim()).filter((x) => x.startsWith('origin/') && x !== 'origin/HEAD').map((x) => x.slice('origin/'.length));
  }

  async ramoBase(cartella: string): Promise<string | undefined> {
    const [remoto, main, master] = await Promise.all([
      git(cartella, ['symbolic-ref', '--short', 'refs/remotes/origin/HEAD']),
      git(cartella, ['rev-parse', '--verify', '--quiet', 'refs/heads/main']),
      git(cartella, ['rev-parse', '--verify', '--quiet', 'refs/heads/master']),
    ]);
    const valore = remoto?.trim() ? remoto.trim().replace(/^origin\//, '') : main !== undefined ? 'main' : master !== undefined ? 'master' : undefined;
    return valore;
  }

  async confronta(percorso: string, base: string | undefined): Promise<Confronto> {
    // Tutte insieme: nessuna dipende dall'altra (le ultime due solo dal ramo di base, già noto).
    const [numstat, nonTracciati, ultimo, contaBase, logBase] = await Promise.all([
      git(percorso, ['diff', 'HEAD', '--numstat']),
      git(percorso, ['ls-files', '--others', '--exclude-standard']),
      git(percorso, ['log', '-1', '--format=%cI']),
      base ? git(percorso, ['rev-list', '--left-right', '--count', `${base}...HEAD`]) : Promise.resolve(undefined),
      base ? git(percorso, ['log', '--format=%h%x09%s', '-n', '6', `${base}..HEAD`]) : Promise.resolve(undefined),
    ]);
    const modifiche = leggiModifiche(numstat ?? '', nonTracciati ?? '');
    let avantiBase = 0, dietroBase = 0, unito = false;
    let commit: { hash: string; titolo: string }[] = [];
    if (base) {
      const conta = contaBase?.trim().split(/\s+/);
      if (conta?.length === 2) { dietroBase = Number(conta[0]) || 0; avantiBase = Number(conta[1]) || 0; }
      unito = avantiBase === 0 && dietroBase > 0;
      commit = (logBase ?? '').split(/\r?\n/).filter(Boolean).map((r) => { const [hash, ...t] = r.split('\t'); return { hash: hash!, titolo: t.join('\t') }; });
    }
    return { avantiBase, dietroBase, unito, commit, modifiche, ultimoCommit: ultimo?.trim() || null };
  }

  async copieDiLavoro(cartella: string): Promise<CopiaDiLavoro[]> {
    const uscita = await git(cartella, ['worktree', 'list', '--porcelain']);
    return uscita === undefined ? [] : leggiWorktreePorcelain(uscita);
  }
}
