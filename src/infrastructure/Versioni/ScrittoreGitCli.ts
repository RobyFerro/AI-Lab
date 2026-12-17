import { Result } from '../../application/Common/Results/Result';
import type { IScrittoreGit } from '../../application/Versioni/IScrittoreGit';
import { VersioniErrors } from '../../application/Versioni/VersioniErrors';
import { gitEsito } from './LettoreGitCli';

export class ScrittoreGitCli implements IScrittoreGit {
  async aggiungiWorktree(cartellaRepository: string, percorso: string, ramo: string, base: string | undefined): Promise<Result<void>> {
    const esiste = (await gitEsito(cartellaRepository, ['rev-parse', '--verify', '--quiet', `refs/heads/${ramo}`])).codice === 0;
    const argomenti = esiste ? ['worktree', 'add', percorso, ramo] : ['worktree', 'add', '--no-track', '-b', ramo, percorso, ...(base ? [base] : [])];
    const r = await gitEsito(cartellaRepository, argomenti);
    return r.codice === 0 ? Result.success(undefined) : Result.failure(VersioniErrors.GitFallito('creare il worktree', r.errori || r.uscita));
  }

  async aggiornaDalRemoto(cartellaRepository: string, ramo: string): Promise<Result<void>> {
    // Senza rete git può restare appeso a lungo: oltre 30 secondi si rinuncia.
    const r = await Promise.race([
      gitEsito(cartellaRepository, ['fetch', '--quiet', 'origin', `refs/heads/${ramo}:refs/remotes/origin/${ramo}`]),
      new Promise<{ codice: number; uscita: string; errori: string }>((ok) => setTimeout(() => ok({ codice: -1, uscita: '', errori: 'nessuna risposta dal remoto entro 30 secondi' }), 30_000)),
    ]);
    return r.codice === 0 ? Result.success(undefined) : Result.failure(VersioniErrors.GitFallito('aggiornare il ramo dal remoto', r.errori || r.uscita));
  }

  async commit(radice: string, percorsi: readonly string[], messaggio: string, correggi: boolean): Promise<Result<string>> {
    if (percorsi.length) {
      const add = await gitEsito(radice, ['add', '-A', '--', ...percorsi]);
      if (add.codice !== 0) return Result.failure(VersioniErrors.GitFallito('preparare i file per il commit', add.errori || add.uscita));
    }
    // Solo i file scelti entrano nel commit, anche se altri erano già nell'area di preparazione.
    const argomenti = ['commit', '-m', messaggio, ...(correggi ? ['--amend'] : []), ...(percorsi.length ? ['--', ...percorsi] : [])];
    const c = await gitEsito(radice, argomenti);
    if (c.codice !== 0) return Result.failure(VersioniErrors.GitFallito('fare il commit', c.errori || c.uscita));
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
      if (r.codice !== 0) return Result.failure(VersioniErrors.GitFallito('ripristinare i file', r.errori || r.uscita));
    }
    if (nuovi.length) {
      const r = await gitEsito(radice, ['clean', '-f', '--', ...nuovi]);
      if (r.codice !== 0) return Result.failure(VersioniErrors.GitFallito('cancellare i file non versionati', r.errori || r.uscita));
    }
    return Result.success(undefined);
  }

  async push(radice: string): Promise<Result<void>> {
    const conRemoto = (await gitEsito(radice, ['rev-parse', '--abbrev-ref', '@{u}'])).codice === 0;
    const r = await gitEsito(radice, conRemoto ? ['push'] : ['push', '-u', 'origin', 'HEAD']);
    return r.codice === 0 ? Result.success(undefined) : Result.failure(VersioniErrors.GitFallito('inviare i commit al remoto', r.errori || r.uscita));
  }

  async inizializza(cartella: string): Promise<Result<boolean>> {
    const init = await gitEsito(cartella, ['init', '-q', '-b', 'main']);
    if (init.codice !== 0) return Result.failure(VersioniErrors.GitFallito('creare il repository', init.errori || init.uscita));
    const primo = await gitEsito(cartella, ['commit', '-q', '--allow-empty', '-m', 'Primo commit']);
    return Result.success(primo.codice === 0);
  }

  async pull(radice: string): Promise<Result<void>> {
    if ((await gitEsito(radice, ['rev-parse', '--abbrev-ref', '@{u}'])).codice !== 0)
      return Result.failure(VersioniErrors.GitFallito('aggiornare dal remoto', 'Questo ramo non segue un ramo del remoto: non c\'è niente da cui aggiornarlo. Il primo «Commit e push…» lo collega.'));
    const r = await Promise.race([
      gitEsito(radice, ['pull', '--ff-only', '--quiet']),
      new Promise<{ codice: number; uscita: string; errori: string }>((ok) => setTimeout(() => ok({ codice: -1, uscita: '', errori: 'nessuna risposta dal remoto entro 60 secondi' }), 60_000)),
    ]);
    return r.codice === 0 ? Result.success(undefined) : Result.failure(VersioniErrors.GitFallito('aggiornare dal remoto (solo avanti veloce)', r.errori || r.uscita));
  }

  async rimuoviWorktree(cartellaRepository: string, percorso: string, forza: boolean): Promise<Result<void>> {
    const r = await gitEsito(cartellaRepository, ['worktree', 'remove', ...(forza ? ['--force'] : []), percorso]);
    return r.codice === 0 ? Result.success(undefined) : Result.failure(VersioniErrors.GitFallito('rimuovere il worktree', r.errori || r.uscita));
  }

  async eliminaRamo(cartellaRepository: string, ramo: string): Promise<Result<void>> {
    const r = await gitEsito(cartellaRepository, ['branch', '-D', '--', ramo]);
    return r.codice === 0 ? Result.success(undefined) : Result.failure(VersioniErrors.GitFallito(`eliminare il ramo ${ramo}`, r.errori || r.uscita));
  }
}
