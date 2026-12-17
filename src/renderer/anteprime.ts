import { Terminal } from '@xterm/xterm';

// Le ultime righe di ogni sessione, lette da un terminale fuori schermo che riceve gli stessi byte del vero:
// così le sequenze di controllo delle interfacce testuali (Claude Code, Codex) diventano testo leggibile.
const terminali = new Map<string, Terminal>();
/** Colonne e righe del terminale vero, per ridisegnare l'anteprima alla stessa misura. */
const misure = new Map<string, { colonne: number; righe: number }>();

export function registraMisura(id: string, colonne: number, righe: number): void {
  misure.set(id, { colonne, righe });
  terminali.get(id)?.resize(colonne, righe);
}
let collegato = false;

function collega() {
  if (collegato) return;
  collegato = true;
  window.ade.terminale.suDati((id, dati) => terminali.get(id)?.write(dati));
}

export async function preparaAnteprima(id: string): Promise<void> {
  collega();
  if (terminali.has(id)) return;
  const m = misure.get(id) ?? { colonne: 100, righe: 30 };
  const t = new Terminal({ cols: m.colonne, rows: m.righe, scrollback: 200, allowProposedApi: false });
  terminali.set(id, t);
  const storico = await window.ade.terminale.storico(id);
  if (storico) t.write(storico);
}

export function ultimeRighe(id: string, quante = 3): string[] {
  const t = terminali.get(id);
  if (!t) return [];
  const b = t.buffer.active;
  const righe: string[] = [];
  for (let i = b.length - 1; i >= 0 && righe.length < quante; i--) {
    const r = b.getLine(i)?.translateToString(true) ?? '';
    if (r.trim() && !/^[\s─━═-]+$/.test(r)) righe.unshift(r.replace(/\s+$/, ''));
  }
  return righe;
}
