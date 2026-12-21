// Il programma del processo delle estensioni (utilityProcess di Electron). Parla con AI Lab solo per messaggi.
import { mkdirSync, readFileSync } from 'node:fs';
import { mkdir, rename, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { format } from 'node:util';
import { Worker } from 'node:worker_threads';
import type { DalHost, VersoHost } from './Protocollo';
import { installaAilab, Runtime } from './Runtime';

interface PortaGenitore { postMessage(m: unknown): void; on(evento: 'message', f: (e: { data: unknown }) => void): void }
const porta = (process as unknown as { parentPort?: PortaGenitore }).parentPort;
if (!porta) throw new Error('Il processo delle estensioni parte solo da AI Lab.');

// Se AI Lab muore di colpo, Windows non chiude i figli: un'estensione ferma in un ciclo lascerebbe vivo questo
// processo (e bloccato l'aggiornamento). La guardia gira in un thread a parte, quindi anche col ciclo in corso.
const GUARDIA = `const { workerData } = require('node:worker_threads');
setInterval(() => { try { process.kill(workerData.padre, 0); } catch { process.kill(workerData.io, 'SIGKILL'); } }, 2000);`;
new Worker(GUARDIA, { eval: true, workerData: { padre: process.ppid, io: process.pid } }).unref();

const posta = (m: DalHost) => porta.postMessage(m);

const FILE_DATI = 'stato.json';
const runtime = new Runtime({
  posta,
  richiedi: (percorso) => createRequire(percorso)(percorso),
  archivio: {
    leggi: (cartella) => {
      try {
        const v = JSON.parse(readFileSync(join(cartella, FILE_DATI), 'utf8')) as unknown;
        return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
      } catch { mkdirSync(cartella, { recursive: true }); return {}; }
    },
    scrivi: async (cartella, dati) => {
      await mkdir(cartella, { recursive: true });
      const f = join(cartella, FILE_DATI);
      await writeFile(f + '.tmp', JSON.stringify(dati, null, 2), 'utf8');
      await rename(f + '.tmp', f);
    },
  },
});

installaAilab(runtime);

// console.log e simili finiscono nel registro di AI Lab, sotto l'estensione che li ha chiamati (la si riconosce dalla pila).
const livelli = { log: 'info', info: 'info', debug: 'info', warn: 'avviso', error: 'errore' } as const;
for (const [metodo, livello] of Object.entries(livelli)) {
  (console as unknown as Record<string, (...a: unknown[]) => void>)[metodo] = (...a: unknown[]) => runtime.registro(runtime.estensioneNellaPila(new Error().stack ?? ''), livello, format(...a));
}

process.on('uncaughtException', (e) => runtime.erroreSenzaPadrone(e));
process.on('unhandledRejection', (e) => runtime.erroreSenzaPadrone(e));

porta.on('message', (e) => {
  const m = e.data as VersoHost;
  void runtime.ricevi(m).then(() => { if (m.tipo === 'ferma') process.exit(0); });
});
posta({ tipo: 'pronto' });
