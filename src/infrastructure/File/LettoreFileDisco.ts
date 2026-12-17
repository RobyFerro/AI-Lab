import { open, readdir, stat } from 'node:fs/promises';
import type { ILettoreFile, TestoFile, VoceCartella } from '../../application/File/ILettoreFile';

export class LettoreFileDisco implements ILettoreFile {
  async elenca(cartella: string): Promise<VoceCartella[]> {
    try { return (await readdir(cartella, { withFileTypes: true })).map((d) => ({ nome: d.name, cartella: d.isDirectory() })); } catch { return []; }
  }

  async leggi(percorso: string, massimoByte: number): Promise<TestoFile | undefined> {
    let dimensione: number, versione: string;
    try { const s = await stat(percorso); if (!s.isFile()) return undefined; dimensione = s.size; versione = `${Math.round(s.mtimeMs)}-${s.size}`; } catch { return undefined; }
    const f = await open(percorso, 'r');
    try {
      const n = Math.min(dimensione, massimoByte);
      const buf = Buffer.alloc(n);
      await f.read(buf, 0, n, 0);
      const binario = buf.subarray(0, Math.min(n, 8000)).includes(0);
      // Un file troncato può finire a metà di un carattere: lì il controllo non è affidabile, e comunque non si salva.
      let nonUtf8 = false;
      if (!binario && dimensione <= massimoByte) { try { new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { nonUtf8 = true; } }
      return { testo: binario ? '' : buf.toString('utf8'), binario, troppoGrande: dimensione > massimoByte, nonUtf8, versione };
    } finally { await f.close(); }
  }
}
