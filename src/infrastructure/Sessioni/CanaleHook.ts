import { randomBytes } from 'node:crypto';
import { createServer, type Server } from 'node:net';
import type { EventoAgente } from '../../domain/Sessioni/Policies/CicloStato';
import { eventoDaHook } from './Agenti/HookClaude';

export type AscoltatoreEventi = (idSessione: string, evento: EventoAgente) => void;

/** Riceve gli eventi degli hook sulla named pipe di questa istanza di AI Lab. Accetta solo messaggi col token giusto. */
export class CanaleHook {
  readonly tubo = `\\\\.\\pipe\\ade-${process.pid}-${randomBytes(4).toString('hex')}`;
  readonly token = randomBytes(16).toString('hex');
  private server: Server | undefined;

  constructor(private readonly ascolta: AscoltatoreEventi) {}

  avvia(): Promise<void> {
    this.server = createServer((socket) => {
      let dati = '';
      socket.setEncoding('utf8');
      socket.on('data', (c) => { dati += c; if (dati.length > 64_000) socket.destroy(); });
      socket.on('end', () => this.ricevi(dati));
      socket.on('error', () => undefined);
    });
    return new Promise((ok, ko) => { this.server!.once('error', ko); this.server!.listen(this.tubo, () => ok()); });
  }

  chiudi(): void { this.server?.close(); }

  private ricevi(testo: string): void {
    for (const riga of testo.split('\n')) {
      if (!riga.trim()) continue;
      let m: { token?: unknown; sessione?: unknown; hook?: unknown; messaggio?: unknown };
      try { m = JSON.parse(riga); } catch { continue; }
      if (m.token !== this.token || typeof m.sessione !== 'string' || typeof m.hook !== 'string') continue;
      const evento = eventoDaHook(m.hook, typeof m.messaggio === 'string' ? m.messaggio : undefined);
      if (evento) this.ascolta(m.sessione, evento);
    }
  }
}
