import { MARGINE_CHAT, type EsitoMargineChatDto } from '../presentation/contracts/api';

/** Una domanda a margine (/btw) e com'è andata. Vivono qui, per sessione, finché AI Lab resta aperto: non entrano nella conversazione. */
export interface VoceMargine {
  readonly id: number;
  readonly domanda: string;
  risposta: string;
  stato: 'attesa' | 'fatto' | 'errore';
  esito: EsitoMargineChatDto['esito'] | '';
  motivo: string;
  sintetica: boolean;
}

export const margine = $state({ di: {} as Record<string, VoceMargine[]> });

let prossima = 0;
/** Claude Code serve una domanda a margine per volta: le altre aspettano qui, in ordine. */
const code = new Map<string, Promise<void>>();

/** Le domande a cui il modello ha già risposto, come seguito della prossima. */
function storia(elenco: readonly VoceMargine[]) {
  return elenco
    .filter((v) => v.stato === 'fatto' && !v.sintetica)
    .slice(-MARGINE_CHAT.storia)
    .map((v) => ({ domanda: v.domanda, risposta: v.risposta.slice(0, MARGINE_CHAT.voce) }));
}

async function manda(idSessione: string, v: VoceMargine): Promise<void> {
  const elenco = margine.di[idSessione] ?? [];
  const prima = elenco.slice(0, elenco.findIndex((x) => x.id === v.id));
  const r = await window.ade.chat.aMargine(idSessione, v.domanda, storia(prima)).catch((): EsitoMargineChatDto => ({ esito: 'errore', risposta: '', sintetica: false, motivo: '' }));
  v.esito = r.esito;
  v.motivo = r.motivo;
  v.sintetica = r.sintetica;
  v.risposta = r.risposta;
  v.stato = r.esito === 'fatto' ? 'fatto' : 'errore';
}

function inCoda(idSessione: string, v: VoceMargine): void {
  const dopo = (code.get(idSessione) ?? Promise.resolve()).then(() => manda(idSessione, v));
  code.set(idSessione, dopo);
  void dopo.finally(() => { if (code.get(idSessione) === dopo) code.delete(idSessione); });
}

export function chiediAMargine(idSessione: string, domanda: string): void {
  const q = domanda.trim().slice(0, MARGINE_CHAT.domanda);
  if (!q) return;
  // Si lavora sull'elenco osservato (quello dentro margine), non sull'array appena creato: solo così l'interfaccia vede le modifiche.
  margine.di[idSessione] ??= [];
  const elenco = margine.di[idSessione]!;
  elenco.push({ id: ++prossima, domanda: q, risposta: '', stato: 'attesa', esito: '', motivo: '', sintetica: false });
  inCoda(idSessione, elenco[elenco.length - 1]!);
}

export function riprovaAMargine(idSessione: string, id: number): void {
  const v = margine.di[idSessione]?.find((x) => x.id === id);
  if (!v || v.stato !== 'errore') return;
  v.stato = 'attesa'; v.esito = ''; v.motivo = ''; v.risposta = '';
  inCoda(idSessione, v);
}

export function svuotaMargine(idSessione: string): void {
  margine.di[idSessione] = (margine.di[idSessione] ?? []).filter((v) => v.stato === 'attesa');
}
