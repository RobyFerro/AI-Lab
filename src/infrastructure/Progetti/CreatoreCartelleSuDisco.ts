import { existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Result } from '../../application/Common/Results/Result';
import type { ICreatoreCartelle } from '../../application/Progetti/ICreatoreCartelle';
import { ProgettiErrors } from '../../application/Progetti/ProgettiErrors';

export class CreatoreCartelleSuDisco implements ICreatoreCartelle {
  crea(dove: string, nome: string): Result<string> {
    const assoluto = resolve(join(dove, nome));
    if (existsSync(assoluto)) return Result.failure(ProgettiErrors.CartellaGiaEsistente(assoluto));
    try {
      mkdirSync(assoluto);
      return Result.success(assoluto);
    } catch (e) {
      return Result.failure(ProgettiErrors.CreazioneFallita(assoluto, e instanceof Error ? e.message : String(e)));
    }
  }
}
