import { createHmac, randomBytes } from 'node:crypto';
import { createServer, type Server } from 'node:net';

export interface RispostaBrowser {
  /** Contenuto MCP già pronto (testo o immagine). */
  readonly contenuto?: readonly unknown[];
  readonly errore?: string;
}
export type GestoreBrowser = (idSessione: string, strumento: string, argomenti: Record<string, unknown>) => Promise<RispostaBrowser>;

/**
 * Domande e risposte fra il server MCP del browser (uno per sessione, avviato dall'agente) e AI Lab, su una named pipe.
 * Ogni sessione ha il suo token, derivato dal suo id: l'agente di una sessione non può comandare il browser di un'altra.
 */
export class CanaleBrowser {
  readonly tubo = `\\\\.\\pipe\\ailab-browser-${process.pid}-${randomBytes(4).toString('hex')}`;
  private readonly segreto = randomBytes(32);
  private server: Server | undefined;
  /** Chi esegue gli strumenti: lo imposta il composition root, che conosce le finestre. */
  gestore: GestoreBrowser = async () => ({ errore: 'Il browser di AI Lab non è pronto.' });

  tokenPer(idSessione: string): string { return createHmac('sha256', this.segreto).update(idSessione).digest('hex'); }

  avvia(): Promise<void> {
    this.server = createServer((socket) => {
      let dati = '';
      socket.setEncoding('utf8');
      socket.on('data', (c) => {
        dati += c;
        if (dati.length > 1_000_000) { socket.destroy(); return; }
        const i = dati.indexOf('\n');
        if (i < 0) return;
        const riga = dati.slice(0, i);
        dati = '';
        void this.rispondi(riga).then((r) => socket.end(JSON.stringify(r) + '\n'));
      });
      socket.on('error', () => undefined);
    });
    return new Promise((ok, ko) => { this.server!.once('error', ko); this.server!.listen(this.tubo, () => ok()); });
  }

  chiudi(): void { this.server?.close(); }

  async rispondi(riga: string): Promise<RispostaBrowser> {
    let m: { token?: unknown; sessione?: unknown; strumento?: unknown; argomenti?: unknown };
    try { m = JSON.parse(riga); } catch { return { errore: 'Richiesta non valida.' }; }
    if (typeof m.sessione !== 'string' || typeof m.strumento !== 'string' || m.token !== this.tokenPer(m.sessione)) return { errore: 'Richiesta non autorizzata.' };
    const argomenti = m.argomenti && typeof m.argomenti === 'object' ? (m.argomenti as Record<string, unknown>) : {};
    try { return await this.gestore(m.sessione, m.strumento, argomenti); } catch (e) { return { errore: e instanceof Error ? e.message : String(e) }; }
  }
}
