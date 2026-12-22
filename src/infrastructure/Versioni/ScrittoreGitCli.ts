import { Result } from '../../application/Common/Results/Result';
import type { IScrittoreGit } from '../../application/Versioni/IScrittoreGit';
import { OperazioniGit, UsciteGit, VersioniErrors } from '../../application/Versioni/VersioniErrors';
import { gitEsito } from './LettoreGitCli';

/** Il segnale di un remoto che non risponde in tempo: il testo per l'utente lo dà UsciteGit. */
const SENZA_RISPOSTA = 'ailab:senza-risposta';

/** Senza rete git può restare appeso a lungo: oltre questi secondi si rinuncia. */
function entro(secondi: number, comando: ReturnType<typeof gitEsito>): ReturnType<typeof gitEsito> {
  return Promise.race([comando, new Promise<Awaited<ReturnType<typeof gitEsito>>>((ok) => setTimeout(() => ok({ codice: -1, uscita: '', errori: SENZA_RISPOSTA }), secondi * 1000))]);
}

export class ScrittoreGitCli implements IScrittoreGit {
  async aggiungiWorktree(cartellaRepository: string, percorso: string, ramo: string, base: string | undefined): Promise<Result<void>> {
    const esiste = (await gitEsito(cartellaRepository, ['rev-parse', '--verify', '--quiet', `refs/heads/${ramo}`])).codice === 0;
    const argomenti = esiste ? ['worktree', 'add', percorso, ramo] : ['worktree', 'add', '--no-track', '-b', ramo, percorso, ...(base ? [base] : [])];
    const r = await gitEsito(cartellaRepository, argomenti);
    return r.codice === 0 ? Result.success(undefined) : Result.failure(VersioniErrors.GitFallito(OperazioniGit.creaWorktree(), r.errori || r.uscita));
  }

  async aggiornaDalRemoto(cartellaRepository: string, ramo: string): Promise<Result<void>> {
    const r = await entro(30, gitEsito(cartellaRepository, ['fetch', '--quiet', 'origin', `refs/heads/${ramo}:refs/remotes/origin/${ramo}`]));
    return r.codice === 0 ? Result.success(undefined) : Result.failure(VersioniErrors.GitFallito(OperazioniGit.aggiornaRamo(), r.errori === SENZA_RISPOSTA ? UsciteGit.senzaRisposta(30) : r.errori || r.uscita));
  }

  async commit(radice: string, percorsi: readonly string[], messaggio: string, correggi: boolean): Promise<Result<string>> {
    if (percorsi.length) {
      const add = await gitEsito(radice, ['add', '-A', '--', ...percorsi]);
      if (add.codice !== 0) return Result.failure(VersioniErrors.GitFallito(OperazioniGit.preparaCommit(), add.errori || add.uscita));
    }
    // Solo i file scelti entrano nel commit, anche se altri erano già nell'area di preparazione.
    const argomenti = ['commit', '-m', messaggio, ...(correggi ? ['--amend'] : []), ...(percorsi.length ? ['--', ...percorsi] : [])];
    const c = await gitEsito(radice, argomenti);
    if (c.codice !== 0) return Result.failure(VersioniErrors.GitFallito(OperazioniGit.commit(), c.errori || c.uscita));
    const hash = (await gitEsito(radice, ['rev-parse', '--short', 'HEAD'])).uscita.trim();
    return Result.success(hash);
  }

  async ripristina(radice: string, percorsi: readonly string[]): Promise<Result<void>> {
    // Versionato = nell'ultimo commit o nell'indice (un file tolto con git rm è solo nel commit,
    // uno aggiunto con git add solo nell'indice): git restore li riporta entrambi. Gli altri sono nuovi.
    const nul = String.fromCharCode(0);
    const [indice, commit] = await Promise.all([
      gitEsito(radice, ['ls-files', '-z', '--', ...percorsi]),
      gitEsito(radice, ['ls-tree', '-r', '-z', '--name-only', 'HEAD', '--', ...percorsi]),
    ]);
    const noti = new Set([...indice.uscita.split(nul), ...(commit.codice === 0 ? commit.uscita.split(nul) : [])].filter(Boolean));
    const tracciati = percorsi.filter((p) => noti.has(p));
    const nuovi = percorsi.filter((p) => !noti.has(p));
    if (tracciati.length) {
      const r = await gitEsito(radice, ['restore', '--source=HEAD', '--staged', '--worktree', '--', ...tracciati]);
      if (r.codice !== 0) return Result.failure(VersioniErrors.GitFallito(OperazioniGit.ripristina(), r.errori || r.uscita));
    }
    if (nuovi.length) {
      const r = await gitEsito(radice, ['clean', '-f', '--', ...nuovi]);
      if (r.codice !== 0) return Result.failure(VersioniErrors.GitFallito(OperazioniGit.cancellaNuovi(), r.errori || r.uscita));
    }
    return Result.success(undefined);
  }

  async push(radice: string): Promise<Result<void>> {
    const conRemoto = (await gitEsito(radice, ['rev-parse', '--abbrev-ref', '@{u}'])).codice === 0;
    const r = await gitEsito(radice, conRemoto ? ['push'] : ['push', '-u', 'origin', 'HEAD']);
    return r.codice === 0 ? Result.success(undefined) : Result.failure(VersioniErrors.GitFallito(OperazioniGit.push(), r.errori || r.uscita));
  }

  async inizializza(cartella: string): Promise<Result<boolean>> {
    const init = await gitEsito(cartella, ['init', '-q', '-b', 'main']);
    if (init.codice !== 0) return Result.failure(VersioniErrors.GitFallito(OperazioniGit.creaRepository(), init.errori || init.uscita));
    const primo = await gitEsito(cartella, ['commit', '-q', '--allow-empty', '-m', 'Primo commit']);
    return Result.success(primo.codice === 0);
  }

  async pull(radice: string): Promise<Result<void>> {
    if ((await gitEsito(radice, ['rev-parse', '--abbrev-ref', '@{u}'])).codice !== 0)
      return Result.failure(VersioniErrors.GitFallito(OperazioniGit.pull(), UsciteGit.senzaRemoto()));
    const r = await entro(60, gitEsito(radice, ['pull', '--ff-only', '--quiet']));
    return r.codice === 0 ? Result.success(undefined) : Result.failure(VersioniErrors.GitFallito(OperazioniGit.pullAvantiVeloce(), r.errori === SENZA_RISPOSTA ? UsciteGit.senzaRisposta(60) : r.errori || r.uscita));
  }

  async scarica(radice: string): Promise<Result<void>> {
    const remoti = (await gitEsito(radice, ['remote'])).uscita.split(/\r?\n/).filter(Boolean);
    if (!remoti.length) return Result.failure(VersioniErrors.GitFallito(OperazioniGit.scarica(), UsciteGit.nessunRemoto()));
    const r = await entro(60, gitEsito(radice, ['fetch', '--quiet', remoti.includes('origin') ? 'origin' : '--all']));
    return r.codice === 0 ? Result.success(undefined) : Result.failure(VersioniErrors.GitFallito(OperazioniGit.scarica(), r.errori === SENZA_RISPOSTA ? UsciteGit.senzaRisposta(60) : r.errori || r.uscita));
  }

  async cambiaRamo(radice: string, ramo: string, daRemoto: boolean): Promise<Result<void>> {
    // switch e non checkout: non può scambiare un nome di file per un ramo, e senza --force non butta mai via modifiche.
    const r = await gitEsito(radice, daRemoto ? ['switch', '--quiet', '--track', '-c', ramo, `refs/remotes/origin/${ramo}`] : ['switch', '--quiet', '--no-guess', ramo]);
    return r.codice === 0 ? Result.success(undefined) : Result.failure(VersioniErrors.GitFallito(OperazioniGit.cambiaRamo(ramo), r.errori || r.uscita));
  }

  async rimuoviWorktree(cartellaRepository: string, percorso: string, forza: boolean): Promise<Result<void>> {
    const r = await gitEsito(cartellaRepository, ['worktree', 'remove', ...(forza ? ['--force'] : []), percorso]);
    return r.codice === 0 ? Result.success(undefined) : Result.failure(VersioniErrors.GitFallito(OperazioniGit.rimuoviWorktree(), r.errori || r.uscita));
  }

  async eliminaRamo(cartellaRepository: string, ramo: string): Promise<Result<void>> {
    const r = await gitEsito(cartellaRepository, ['branch', '-D', '--', ramo]);
    return r.codice === 0 ? Result.success(undefined) : Result.failure(VersioniErrors.GitFallito(OperazioniGit.eliminaRamo(ramo), r.errori || r.uscita));
  }
}
