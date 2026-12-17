import { rename, rm, writeFile } from 'node:fs/promises';
import type { IScrittoreFile } from '../../application/File/IScrittoreFile';

export class ScrittoreFileDisco implements IScrittoreFile {
  /** Scrive accanto e poi sostituisce: un'interruzione a metà non lascia il file mezzo vuoto. */
  async scrivi(percorso: string, testo: string): Promise<void> {
    const temporaneo = `${percorso}.ailab-${process.pid}.tmp`;
    await writeFile(temporaneo, testo, 'utf8');
    try { await rename(temporaneo, percorso); }
    catch {
      // Su Windows la sostituzione fallisce se un altro programma tiene il file aperto: allora si scrive direttamente.
      // Il temporaneo si toglie comunque, anche se pure la scrittura diretta fallisce (file in sola lettura).
      try { await writeFile(percorso, testo, 'utf8'); }
      finally { await rm(temporaneo, { force: true }); }
    }
  }
}
