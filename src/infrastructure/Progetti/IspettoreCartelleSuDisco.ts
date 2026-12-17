import { existsSync, statSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import type { IIspettoreCartelle } from '../../application/Progetti/IIspettoreCartelle';

export class IspettoreCartelleSuDisco implements IIspettoreCartelle {
  cartellaEsistente(percorso: string): string | undefined {
    if (percorso.trim() === '') return undefined;
    const assoluto = resolve(percorso.trim());
    try {
      return statSync(assoluto).isDirectory() ? assoluto : undefined;
    } catch {
      return undefined;
    }
  }

  /** .git è una cartella nel repository principale e un file nei worktree: basta che esista. */
  eRepositoryGit(cartella: string): boolean {
    return existsSync(join(cartella, '.git'));
  }

  fileEsistente(percorso: string): boolean {
    try {
      return statSync(percorso).isFile();
    } catch {
      return false;
    }
  }

  nomeCartella(cartella: string): string {
    return basename(cartella);
  }
}
