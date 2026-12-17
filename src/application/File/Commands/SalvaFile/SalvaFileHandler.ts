import { adattaAlFile } from '../../../../domain/File/Policies/FineRiga';
import { eRelativoSicuro } from '../../../../domain/Versioni/Policies/Percorsi';
import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { assolutoIn, cartellaDeiFile } from '../../CartellaFile';
import { FileErrors } from '../../FileErrors';
import { SalvaFileCommand } from './SalvaFileCommand';

const MASSIMO = 2 * 1024 * 1024;

export class SalvaFileHandler implements RequestHandler<SalvaFileCommand, Result<{ versione: string }>> {
  constructor(private readonly p: Porte) {}

  async handle(c: SalvaFileCommand): Promise<Result<{ versione: string }>> {
    if (!eRelativoSicuro(c.percorso)) return Result.failure(FileErrors.PercorsoNonValido(c.percorso));
    const dove = await cartellaDeiFile(this.p, c.bersaglio, c.dallaRadice);
    if (!dove.ok) return Result.failure(dove.error);
    const assoluto = assolutoIn(dove.value.cartella, c.percorso);
    // Solo file che esistono e che AI Lab ha letto per intero: un file troncato a 2 MB, salvato, perderebbe la coda.
    const ora = await this.p.lettoreFile.leggi(assoluto, MASSIMO);
    if (!ora) return Result.failure(FileErrors.NonTrovato(c.percorso));
    if (ora.binario || ora.troppoGrande || ora.nonUtf8) return Result.failure(FileErrors.NonModificabile(c.percorso));
    // L'agente lavora sugli stessi file: se il disco è cambiato dopo l'apertura, non si sovrascrive.
    if (ora.versione !== c.versione) return Result.failure(FileErrors.CambiatoSulDisco(c.percorso));
    try { await this.p.scrittoreFile.scrivi(assoluto, adattaAlFile(c.testo, ora.testo)); }
    catch (e) { return Result.failure(FileErrors.ScritturaFallita(c.percorso, e instanceof Error ? e.message : String(e))); }
    const dopo = await this.p.lettoreFile.leggi(assoluto, MASSIMO);
    this.p.log.info('file salvato', { percorso: c.percorso });
    return Result.success({ versione: dopo?.versione ?? '' });
  }
}

export const definizione = definisciHandler(SalvaFileCommand.tipo, (p) => new SalvaFileHandler(p));
