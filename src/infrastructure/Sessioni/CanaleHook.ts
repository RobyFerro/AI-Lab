import { randomBytes } from 'node:crypto';
import { createServer as creaHttp, type IncomingMessage, type Server as ServerHttp, type ServerResponse } from 'node:http';
import { createServer, type Server } from 'node:net';
import type { EventoAgente } from '../../domain/Sessioni/Policies/CicloStato';
import { eventoDaHook } from './Agenti/HookClaude';

export type AscoltatoreEventi = (idSessione: string, evento: EventoAgente) => void;

/**
 * Riceve gli eventi degli hook di questa istanza di AI Lab, per due strade: una chiamata HTTP locale (la strada veloce:
 * Claude Code non avvia nessun programma) e la named pipe dello script dell'hook (SessionStart, e le versioni di Claude Code
 * senza hook HTTP). Accetta solo messaggi col token giusto.
 */
export class CanaleHook {
  readonly tubo = `\\\\.\\pipe\\ade-${process.pid}-${randomBytes(4).toString('hex')}`;
  readonly token = randomBytes(16).toString('hex');
  private server: Server | undefined;
  private http: ServerHttp | undefined;
  private porta = 0;

  constructor(private readonly ascolta: AscoltatoreEventi) {}

  async avvia(): Promise<void> {
    this.server = createServer((socket) => {
      let dati = '';
      socket.setEncoding('utf8');
      socket.on('data', (c) => { dati += c; if (dati.length > 64_000) socket.destroy(); });
      socket.on('end', () => this.ricevi(dati));
      socket.on('error', () => undefined);
    });
    await new Promise<void>((ok, ko) => { this.server!.once('error', ko); this.server!.listen(this.tubo, () => ok()); });
    // L'ascolto HTTP è un di più: se non parte, gli hook restano tutti sulla pipe.
    await new Promise<void>((ok) => {
      const h = creaHttp((q, r) => this.suRichiesta(q, r));
      h.once('error', () => ok());
      h.listen(0, '127.0.0.1', () => {
        const a = h.address();
        if (a && typeof a === 'object') { this.http = h; this.porta = a.port; }
        ok();
      });
    });
  }

  chiudi(): void { this.server?.close(); this.http?.close(); this.http?.closeAllConnections(); this.porta = 0; }

  /** L'indirizzo a cui Claude Code manda gli hook di una sessione (segue /NomeHook); undefined se l'ascolto HTTP non c'è. */
  urlPer(idSessione: string): string | undefined {
    return this.porta ? `http://127.0.0.1:${this.porta}/h/${encodeURIComponent(idSessione)}/${this.token}` : undefined;
  }

  private suRichiesta(q: IncomingMessage, r: ServerResponse): void {
    const m = q.method === 'POST' ? /^\/h\/([^/]+)\/([^/]+)\/([A-Za-z]+)$/.exec(q.url ?? '') : null;
    if (!m || m[2] !== this.token) { q.resume(); r.writeHead(404); r.end(); return; }
    const sessione = decodeURIComponent(m[1]!);
    const hook = m[3]!;
    // Claude Code aspetta la risposta prima di proseguire: si risponde subito, senza leggere corpi che non servono
    // (quello di PostToolUse porta l'intero risultato dello strumento).
    const fine = () => { r.writeHead(200, { 'content-type': 'application/json' }); r.end('{}'); };
    if (hook !== 'Notification') { q.resume(); fine(); this.consegna(sessione, hook); return; }
    let dati = '';
    q.setEncoding('utf8');
    q.on('data', (c: string) => { if (dati.length < 64_000) dati += c; });
    q.on('error', () => undefined);
    q.on('end', () => {
      fine();
      let messaggio: string | undefined;
      try { const j = JSON.parse(dati) as { message?: unknown }; if (typeof j.message === 'string') messaggio = j.message.slice(0, 300); } catch { /* senza motivo */ }
      this.consegna(sessione, hook, messaggio);
    });
  }

  private ricevi(testo: string): void {
    for (const riga of testo.split('\n')) {
      if (!riga.trim()) continue;
      let m: { token?: unknown; sessione?: unknown; hook?: unknown; messaggio?: unknown };
      try { m = JSON.parse(riga); } catch { continue; }
      if (m.token !== this.token || typeof m.sessione !== 'string' || typeof m.hook !== 'string') continue;
      this.consegna(m.sessione, m.hook, typeof m.messaggio === 'string' ? m.messaggio : undefined);
    }
  }

  private consegna(sessione: string, hook: string, messaggio?: string): void {
    const evento = eventoDaHook(hook, messaggio);
    if (evento) this.ascolta(sessione, evento);
  }
}
