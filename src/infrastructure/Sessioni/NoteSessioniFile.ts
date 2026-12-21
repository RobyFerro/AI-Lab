import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { INoteSessioni } from '../../application/Sessioni/INoteSessioni';

/** Gli id delle sessioni sono uuid: con altro non si compone un nome di file. */
const ID = /^[A-Za-z0-9-]{1,80}$/;

/** Le note di ogni sessione in <cartella>/<id>.md. Si scrive in un file a parte e poi lo si sposta: un'interruzione non lascia note a metà. */
export class NoteSessioniFile implements INoteSessioni {
  constructor(private readonly cartella: string) {}

  leggi(idSessione: string): string {
    if (!ID.test(idSessione)) return '';
    try { return readFileSync(this.file(idSessione), 'utf8'); } catch { return ''; }
  }

  scrivi(idSessione: string, testo: string): void {
    if (!ID.test(idSessione)) return;
    if (!testo) { this.togli(idSessione); return; }
    mkdirSync(this.cartella, { recursive: true });
    const provvisorio = this.file(idSessione) + '.tmp';
    writeFileSync(provvisorio, testo, 'utf8');
    renameSync(provvisorio, this.file(idSessione));
  }

  togli(idSessione: string): void {
    if (ID.test(idSessione)) rmSync(this.file(idSessione), { force: true });
  }

  private file(id: string): string { return join(this.cartella, id + '.md'); }
}
