import { readdir, readFile, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import type { ILettoreEstensioni, LetturaManifesto } from '../../application/Estensioni/ILettoreEstensioni';

/** Un package.json più grande di così non è un manifesto. */
const MASSIMO_MANIFESTO = 256 * 1024;

/** Le estensioni installate stanno ciascuna in una sottocartella di cartellaInstallate (%APPDATA%\ade\estensioni). */
export class LettoreEstensioniDisco implements ILettoreEstensioni {
  constructor(private readonly cartellaInstallateBase: string) {}

  async cartelleInstallate(): Promise<readonly string[]> {
    const voci = await readdir(this.cartellaInstallateBase, { withFileTypes: true }).catch(() => []);
    return voci.filter((v) => v.isDirectory() && !v.name.startsWith('.')).map((v) => join(this.cartellaInstallateBase, v.name)).sort();
  }

  async cartellaEsistente(cartella: string): Promise<boolean> {
    return (await stat(cartella).catch(() => null))?.isDirectory() ?? false;
  }

  async leggiManifesto(cartella: string): Promise<LetturaManifesto | undefined> {
    const f = join(cartella, 'package.json');
    const s = await stat(f).catch(() => null);
    if (!s?.isFile()) return undefined;
    if (s.size > MASSIMO_MANIFESTO) return { errore: `file di ${s.size} byte` };
    try {
      const testo = (await readFile(f, 'utf8')).replace(/^\uFEFF/, '');
      return { json: JSON.parse(testo) as unknown };
    } catch (e) {
      return { errore: e instanceof Error ? e.message : String(e) };
    }
  }

  async fileEsistente(percorso: string): Promise<boolean> {
    return (await stat(percorso).catch(() => null))?.isFile() ?? false;
  }

  percorsoPrincipale(cartella: string, principale: string): string {
    return resolve(cartella, principale);
  }
}
