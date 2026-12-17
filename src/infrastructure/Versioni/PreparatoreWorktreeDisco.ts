import { execFile } from 'node:child_process';
import { copyFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { Result } from '../../application/Common/Results/Result';
import type { IPreparatoreWorktree } from '../../application/Versioni/IPreparatoreWorktree';
import { VersioniErrors } from '../../application/Versioni/VersioniErrors';

const DIECI_MINUTI = 10 * 60 * 1000;

export class PreparatoreWorktreeDisco implements IPreparatoreWorktree {
  async copia(repo: string, worktree: string, file: readonly string[]): Promise<number> {
    let n = 0;
    for (const f of file) {
      if (f.split(/[\\/]/).includes('..')) continue;
      const verso = join(worktree, f);
      try { await mkdir(dirname(verso), { recursive: true }); await copyFile(join(repo, f), verso); n++; } catch { /* un file sparito nel frattempo non ferma gli altri */ }
    }
    return n;
  }

  esegui(cartella: string, comando: string): Promise<Result<void>> {
    return new Promise((ok) => {
      execFile('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', comando], { cwd: cartella, windowsHide: true, timeout: DIECI_MINUTI, maxBuffer: 16 * 1024 * 1024 }, (errore, stdout, stderr) => {
        if (!errore) { ok(Result.success(undefined)); return; }
        const coda = (String(stderr) || String(stdout)).trim().split(/\r?\n/).slice(-6).join('\n');
        ok(Result.failure(VersioniErrors.PreparazioneFallita(comando, coda || errore.message)));
      });
    });
  }
}
