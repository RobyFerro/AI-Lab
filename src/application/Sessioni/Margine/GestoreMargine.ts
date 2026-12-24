import { dopoLaRiapertura, LIMITI_MARGINE, storiaPrimaDi, titoloDaDomanda, type ChatAMargine, type DomandaAMargine } from '../../../domain/Sessioni/Policies/Margine';
import type { IGeneratoreId, ILog, IOrologio } from '../../Common/Porte/IOrologio';
import type { EsitoMargineChat, IChat } from '../IChat';
import type { IArchivioMargine, IMargine } from '../IMargine';

export interface PorteMargine {
  readonly chat: Pick<IChat, 'aMargine'>;
  readonly archivio: IArchivioMargine;
  readonly generatoreId: IGeneratoreId;
  readonly orologio: IOrologio;
  readonly log: ILog;
}

const NON_RIUSCITA: EsitoMargineChat = { esito: 'errore', risposta: '', sintetica: false, motivo: '' };

/** Tiene le chat a margine e la loro fila. Vive nel processo principale: le finestre vanno e vengono, le risposte no. */
export class GestoreMargine implements IMargine {
  /** Le chat lette finora, per sessione. Non si modificano: ogni cambiamento ne mette una nuova al posto della vecchia. */
  private readonly tutte = new Map<string, readonly ChatAMargine[]>();
  /** Le sessioni le cui chat salvate non si sono ancora lasciate leggere: finché è così non si scrive, per non cancellarle. */
  private readonly nonLette = new Set<string>();
  private readonly file = new Map<string, { readonly idChat: string; readonly idDomanda: string }[]>();
  /** Le sessioni a cui Claude Code sta rispondendo ora. */
  private readonly occupate = new Set<string>();
  private ascoltatore: (idSessione: string, idChat: string, chat: ChatAMargine | null) => void = () => undefined;

  constructor(private readonly p: PorteMargine) {}

  suCambio(a: (idSessione: string, idChat: string, chat: ChatAMargine | null) => void): void { this.ascoltatore = a; }

  elenco(idSessione: string): readonly ChatAMargine[] {
    const note = this.tutte.get(idSessione);
    if (note && !this.nonLette.has(idSessione)) return note;
    try {
      const salvate = this.p.archivio.leggi(idSessione).map(dopoLaRiapertura);
      this.nonLette.delete(idSessione);
      this.tutte.set(idSessione, [...salvate, ...(note ?? [])]);
      // Lette in ritardo: chi aveva già chiesto l'elenco non le ha viste.
      if (note) for (const c of salvate) this.ascoltatore(idSessione, c.id, c);
    } catch (e) {
      this.nonLette.add(idSessione);
      this.tutte.set(idSessione, note ?? []);
      this.p.log.info('chat a margine non lette', { id: idSessione, motivo: String(e) });
    }
    return this.tutte.get(idSessione)!;
  }

  chiedi(idSessione: string, idChat: string | null, domanda: string): string | null {
    const testo = domanda.trim().slice(0, LIMITI_MARGINE.domanda);
    if (!testo) return null;
    const ora = this.p.orologio.adesso();
    const chat = idChat === null
      ? { id: this.p.generatoreId.nuovo(), titolo: titoloDaDomanda(testo), creataIl: ora, aggiornataIl: ora, daLeggere: false, domande: [] }
      : this.trova(idSessione, idChat);
    if (!chat) return null;
    const nuova: DomandaAMargine = { id: this.p.generatoreId.nuovo(), domanda: testo, risposta: '', stato: 'in-fila', esito: '', motivo: '', sintetica: false };
    this.metti(idSessione, { ...chat, aggiornataIl: ora, domande: [...chat.domande, nuova] });
    this.accoda(idSessione, chat.id, nuova.id);
    return chat.id;
  }

  riprova(idSessione: string, idChat: string, idDomanda: string): void {
    const d = this.domanda(idSessione, idChat, idDomanda);
    if (d?.stato !== 'errore' && !d?.sintetica) return;
    this.cambia(idSessione, idChat, idDomanda, { stato: 'in-fila', esito: '', motivo: '', risposta: '', sintetica: false });
    this.accoda(idSessione, idChat, idDomanda);
  }

  togliDomanda(idSessione: string, idChat: string, idDomanda: string): void {
    const chat = this.trova(idSessione, idChat);
    if (!chat || this.domanda(idSessione, idChat, idDomanda)?.stato !== 'in-fila') return;
    const domande = chat.domande.filter((d) => d.id !== idDomanda);
    if (domande.length) this.metti(idSessione, { ...chat, domande });
    else this.elimina(idSessione, idChat);
  }

  rinomina(idSessione: string, idChat: string, titolo: string): void {
    const chat = this.trova(idSessione, idChat);
    const pulito = titolo.replace(/\s+/g, ' ').trim().slice(0, LIMITI_MARGINE.titolo);
    if (chat && pulito && pulito !== chat.titolo) this.metti(idSessione, { ...chat, titolo: pulito });
  }

  elimina(idSessione: string, idChat: string): void {
    if (!this.trova(idSessione, idChat)) return;
    this.salva(idSessione, this.elenco(idSessione).filter((c) => c.id !== idChat));
    this.ascoltatore(idSessione, idChat, null);
  }

  letta(idSessione: string, idChat: string): void {
    const chat = this.trova(idSessione, idChat);
    if (chat?.daLeggere) this.metti(idSessione, { ...chat, daLeggere: false });
  }

  dimentica(idSessione: string): void {
    this.tutte.delete(idSessione);
    this.nonLette.delete(idSessione);
    this.file.delete(idSessione);
    try { this.p.archivio.togli(idSessione); } catch (e) { this.p.log.info('chat a margine non eliminate', { id: idSessione, motivo: String(e) }); }
  }

  private trova(idSessione: string, idChat: string): ChatAMargine | undefined { return this.elenco(idSessione).find((c) => c.id === idChat); }
  private domanda(idSessione: string, idChat: string, idDomanda: string): DomandaAMargine | undefined { return this.trova(idSessione, idChat)?.domande.find((d) => d.id === idDomanda); }

  private cambia(idSessione: string, idChat: string, idDomanda: string, campi: Partial<DomandaAMargine>, dellaChat: Partial<ChatAMargine> = {}): void {
    const chat = this.trova(idSessione, idChat);
    if (chat) this.metti(idSessione, { ...chat, ...dellaChat, domande: chat.domande.map((d) => (d.id === idDomanda ? { ...d, ...campi } : d)) });
  }

  private metti(idSessione: string, chat: ChatAMargine): void {
    const prima = this.elenco(idSessione);
    this.salva(idSessione, prima.some((c) => c.id === chat.id) ? prima.map((c) => (c.id === chat.id ? chat : c)) : [...prima, chat]);
    this.ascoltatore(idSessione, chat.id, chat);
  }

  /** Se il disco rifiuta, le chat restano in memoria: si perdono solo alla chiusura, e la prossima modifica ci riprova. */
  private salva(idSessione: string, chat: readonly ChatAMargine[]): void {
    this.tutte.set(idSessione, chat);
    if (this.nonLette.has(idSessione)) return;
    try { this.p.archivio.scrivi(idSessione, chat); } catch (e) { this.p.log.info('chat a margine non salvate', { id: idSessione, motivo: String(e) }); }
  }

  private accoda(idSessione: string, idChat: string, idDomanda: string): void {
    const fila = this.file.get(idSessione) ?? [];
    fila.push({ idChat, idDomanda });
    this.file.set(idSessione, fila);
    void this.avanti(idSessione);
  }

  private async avanti(idSessione: string): Promise<void> {
    if (this.occupate.has(idSessione)) return;
    this.occupate.add(idSessione);
    try {
      for (let x = this.file.get(idSessione)?.shift(); x; x = this.file.get(idSessione)?.shift()) await this.servi(idSessione, x.idChat, x.idDomanda);
    } finally { this.occupate.delete(idSessione); }
  }

  private async servi(idSessione: string, idChat: string, idDomanda: string): Promise<void> {
    const chat = this.trova(idSessione, idChat), d = this.domanda(idSessione, idChat, idDomanda);
    // Nel frattempo può essere stata tolta, lei o la sua chat.
    if (!chat || d?.stato !== 'in-fila') return;
    this.cambia(idSessione, idChat, idDomanda, { stato: 'attesa' });
    const r = await this.p.chat.aMargine(idSessione, d.domanda, storiaPrimaDi(chat, idDomanda)).catch(() => NON_RIUSCITA);
    const esito = r.esito === 'fatto' ? { stato: 'fatto', esito: '' } as const : { stato: 'errore', esito: r.esito } as const;
    this.cambia(idSessione, idChat, idDomanda, { ...esito, risposta: r.risposta, motivo: r.motivo, sintetica: r.sintetica }, { aggiornataIl: this.p.orologio.adesso(), daLeggere: true });
  }
}
