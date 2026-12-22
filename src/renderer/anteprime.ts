import { Terminal } from '@xterm/xterm';
import type { VoceChatDto } from '../presentation/contracts/api';
import { righeVoce, senzaCampo } from './righeAnteprima';

// Le ultime righe di ogni sessione. In un terminale si leggono da uno fuori schermo che riceve gli stessi byte del vero:
// così le sequenze di controllo delle interfacce testuali (Claude Code, Codex) diventano testo leggibile.
const terminali = new Map<string, Terminal>();
/** Colonne e righe del terminale vero, per ridisegnare l'anteprima alla stessa misura. */
const misure = new Map<string, { colonne: number; righe: number }>();
/** Le sessioni in chat non scrivono in un terminale: di loro si tengono le ultime voci della conversazione. */
const chat = new Map<string, VoceChatDto[]>();
const VOCI_TENUTE = 12;

export function registraMisura(id: string, colonne: number, righe: number): void {
  misure.set(id, { colonne, righe });
  terminali.get(id)?.resize(colonne, righe);
}
let collegato = false;

async function leggiChat(id: string): Promise<void> {
  const { voci } = await window.ade.chat.storico(id);
  // Le voci arrivate durante la lettura sono già nello storico o più nuove: non si perdono.
  const nuove = (chat.get(id) ?? []).filter((v) => !voci.some((x) => x.id === v.id));
  chat.set(id, [...voci, ...nuove].slice(-VOCI_TENUTE));
}

function collega() {
  if (collegato) return;
  collegato = true;
  window.ade.terminale.suDati((id, dati) => terminali.get(id)?.write(dati));
  window.ade.chat.suVoce((id, v, padre) => {
    const voci = chat.get(id);
    if (!voci || padre) return;
    const i = voci.findIndex((x) => x.id === v.id);
    if (i >= 0) voci[i] = v; else chat.set(id, [...voci, v].slice(-VOCI_TENUTE));
  });
  window.ade.chat.suAzzerata((id) => { if (chat.has(id)) { chat.set(id, []); void leggiChat(id); } });
}

export async function preparaAnteprima(id: string, inChat = false): Promise<void> {
  collega();
  if (inChat) {
    if (chat.has(id)) return;
    chat.set(id, []);
    await leggiChat(id);
    return;
  }
  // Ripartita nel terminale dopo essere stata in chat: valgono le righe del terminale.
  chat.delete(id);
  if (terminali.has(id)) return;
  const m = misure.get(id) ?? { colonne: 100, righe: 30 };
  const t = new Terminal({ cols: m.colonne, rows: m.righe, scrollback: 200, allowProposedApi: false });
  terminali.set(id, t);
  const storico = await window.ade.terminale.storico(id);
  if (storico) t.write(storico);
}

export function ultimeRighe(id: string, quante = 3): string[] {
  const voci = chat.get(id);
  if (voci) return voci.flatMap(righeVoce).slice(-quante);
  const t = terminali.get(id);
  if (!t) return [];
  const b = t.buffer.active;
  const righe: string[] = [];
  for (let i = Math.max(0, b.length - quante - 60); i < b.length; i++) {
    const r = (b.getLine(i)?.translateToString(true) ?? '').trimEnd();
    if (r) righe.push(r);
  }
  return senzaCampo(righe).slice(-quante);
}
