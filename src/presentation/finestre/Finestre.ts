import type { BrowserWindow } from 'electron';

const viva = (f: BrowserWindow | null | undefined): f is BrowserWindow => !!f && !f.isDestroyed();

/**
 * Le finestre di AI Lab: la principale e quelle staccate, ognuna con una sessione sola. Una sessione sta in una finestra sola:
 * ciò che riguarda una sessione va alla finestra che la mostra; il resto (aggiornamenti, estensioni, browser) resta alla principale.
 */
export class Finestre {
  principale: BrowserWindow | null = null;
  private readonly staccate = new Map<string, BrowserWindow>();
  /** File (e note) non salvati, per finestra: la chiusura chiede conferma sulla somma. */
  private readonly nonSalvati = new Map<number, number>();

  tutte(): BrowserWindow[] { return [this.principale, ...this.staccate.values()].filter(viva); }
  /** La finestra che mostra la sessione: quella staccata, se c'è, altrimenti la principale. */
  di(idSessione: string): BrowserWindow | null { const s = this.staccate.get(idSessione); return viva(s) ? s : viva(this.principale) ? this.principale : null; }
  staccata(idSessione: string): BrowserWindow | undefined { const s = this.staccate.get(idSessione); return viva(s) ? s : undefined; }
  sessioneDi(f: BrowserWindow): string | undefined { for (const [id, x] of this.staccate) if (x === f) return id; return undefined; }
  secondarie(): BrowserWindow[] { return [...this.staccate.values()].filter(viva); }

  registra(idSessione: string, f: BrowserWindow): void { this.staccate.set(idSessione, f); }
  togli(idSessione: string): void { this.staccate.delete(idSessione); }

  impostaNonSalvati(idMittente: number, quanti: number): void { if (quanti > 0) this.nonSalvati.set(idMittente, quanti); else this.nonSalvati.delete(idMittente); }
  nonSalvatiDi(f: BrowserWindow): number { return this.nonSalvati.get(f.webContents.id) ?? 0; }
  dimenticaNonSalvati(idMittente: number): void { this.nonSalvati.delete(idMittente); }
  totaleNonSalvati(): number { let n = 0; for (const f of this.tutte()) n += this.nonSalvati.get(f.webContents.id) ?? 0; return n; }

  /** AI Lab è in primo piano se lo è una qualunque delle sue finestre. */
  inPrimoPiano(): boolean { return this.tutte().some((f) => f.isFocused()); }

  invia(f: BrowserWindow | null | undefined, canale: string, ...argomenti: unknown[]): void { if (viva(f)) f.webContents.send(canale, ...argomenti); }
  aTutte(canale: string, ...argomenti: unknown[]): void { for (const f of this.tutte()) f.webContents.send(canale, ...argomenti); }
}
