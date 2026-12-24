import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ChatAMargine, DomandaAMargine, IArchivioMargine } from '../../application/Sessioni/IMargine';

/** Gli id delle sessioni sono uuid: con altro non si compone un nome di file. */
const ID = /^[A-Za-z0-9-]{1,80}$/;
const STATI: readonly DomandaAMargine['stato'][] = ['in-fila', 'attesa', 'fatto', 'errore'];
const ESITI: readonly DomandaAMargine['esito'][] = ['', 'occupato', 'tempo', 'errore', 'interrotta'];

const oggetto = (x: unknown): Record<string, unknown> => (x && typeof x === 'object' ? (x as Record<string, unknown>) : {});
const testo = (x: unknown): string => (typeof x === 'string' ? x : '');
const elenco = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
const data = (x: unknown): string => (Number.isNaN(Date.parse(testo(x))) ? '' : testo(x));
/** Un id vale una volta sola: in un file copiato a mano resta il primo. */
const senzaDoppioni = <T extends { readonly id: string }>(l: readonly T[]): T[] => l.filter((x, i) => l.findIndex((y) => y.id === x.id) === i);

function domanda(x: unknown): DomandaAMargine[] {
  const o = oggetto(x), id = testo(o['id']), d = testo(o['domanda']);
  if (!id || !d) return [];
  const stato = STATI.find((s) => s === o['stato']) ?? 'errore';
  const esito = ESITI.find((e) => e === o['esito']) ?? (stato === 'errore' ? 'interrotta' : '');
  return [{ id, domanda: d, risposta: testo(o['risposta']), stato, esito, motivo: testo(o['motivo']), sintetica: o['sintetica'] === true }];
}

function chat(x: unknown): ChatAMargine[] {
  const o = oggetto(x), id = testo(o['id']), domande = senzaDoppioni(elenco(o['domande']).flatMap(domanda));
  if (!id || !domande.length) return [];
  return [{ id, titolo: testo(o['titolo']) || domande[0]!.domanda, creataIl: data(o['creataIl']), aggiornataIl: data(o['aggiornataIl']), daLeggere: o['daLeggere'] === true, domande }];
}

/**
 * Le chat a margine di ogni sessione in <cartella>/<id>.json. Di un file scritto a mano o da un'altra versione si tiene ciò che si capisce.
 * Si scrive in un file a parte e poi lo si sposta: un'interruzione non lascia un file a metà.
 */
export class ArchivioMargineFile implements IArchivioMargine {
  constructor(private readonly cartella: string) {}

  leggi(idSessione: string): ChatAMargine[] {
    if (!ID.test(idSessione)) return [];
    let scritto: string;
    // Se il file non c'è, non ci sono chat. Se c'è ma non si legge (occupato da un altro programma) l'errore passa: non va scambiato per vuoto.
    try { scritto = readFileSync(this.file(idSessione), 'utf8'); } catch (e) { if ((e as NodeJS.ErrnoException).code === 'ENOENT') return []; throw e; }
    try { return senzaDoppioni(elenco(oggetto(JSON.parse(scritto))['chat']).flatMap(chat)); } catch { return []; }
  }

  scrivi(idSessione: string, tutte: readonly ChatAMargine[]): void {
    if (!ID.test(idSessione)) return;
    if (!tutte.length) { this.togli(idSessione); return; }
    mkdirSync(this.cartella, { recursive: true });
    const provvisorio = this.file(idSessione) + '.tmp';
    writeFileSync(provvisorio, JSON.stringify({ chat: tutte }), 'utf8');
    renameSync(provvisorio, this.file(idSessione));
  }

  togli(idSessione: string): void {
    if (ID.test(idSessione)) rmSync(this.file(idSessione), { force: true });
  }

  private file(id: string): string { return join(this.cartella, id + '.json'); }
}
