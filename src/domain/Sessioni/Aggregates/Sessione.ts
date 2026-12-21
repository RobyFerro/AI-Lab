import { eRiprendibile, type IdAgente, type InterfacciaClaude } from '../../Shared/Agente';
import type { ValoriAmbiente } from '../../Ambiente/Policies/OpzioniClaude';
import { nomeDaMessaggio } from '../Policies/NomeAutomatico';
import { prossimoStato, statoAllaRiapertura, type EventoAgente, type StatoSessione } from '../Policies/CicloStato';

export interface DatiSessione {
  readonly id: string;
  readonly idProgetto: string;
  readonly nome: string;
  readonly agente: IdAgente;
  readonly cartella: string;
  /** L'id che AI Lab assegna alla conversazione dell'agente (per Claude Code: --session-id). */
  readonly idConversazione: string;
  /** Il modello passato all'agente all'avvio; vuoto = il suo predefinito. */
  readonly modello: string;
  /** Argomenti in più scritti dall'utente, aggiunti alla riga di comando dell'agente. */
  readonly argomenti: string;
  readonly giaAvviata: boolean;
  readonly stato: StatoSessione;
  /** Da quando la sessione è nello stato attuale. */
  readonly statoDal: string;
  /** Perché ti aspetta (il testo della richiesta dell'agente), se lo sappiamo. */
  readonly motivo: string | undefined;
  readonly creataIl: string;
  /** Fissata in cima all'elenco del progetto, sempre visibile anche col filtro. */
  readonly fissata?: boolean;
  /** In archivio: non si cancella, ma esce dagli elenchi finché non la si toglie dall'archivio. */
  readonly archiviata?: boolean;
  /** Le opzioni di Claude (variabili d'ambiente) di questa sessione, sopra quelle del progetto e di AI Lab. */
  readonly ambiente?: ValoriAmbiente;
  /** Con quale interfaccia è partita l'ultima volta (solo Claude Code); assente: terminale. */
  readonly interfaccia?: InterfacciaClaude;
  /** Creata senza nome: ne ha uno provvisorio, e prende quello del primo messaggio. Rinominarla a mano lo fissa. */
  readonly nomeAutomatico?: boolean;
}

export class Sessione {
  private constructor(private dati: DatiSessione) {}

  static nuova(d: Omit<DatiSessione, 'giaAvviata' | 'stato' | 'statoDal' | 'motivo'>): Sessione {
    return new Sessione({ ...d, giaAvviata: false, stato: 'mai-avviata', statoDal: d.creataIl, motivo: undefined });
  }

  /** Una conversazione nata fuori da AI Lab (Claude Code in un terminale qualsiasi): parte già «da riprendere». */
  /** ultimo: quando la conversazione è stata scritta l'ultima volta (da lì è «da riprendere»). */
  static daConversazione(d: Omit<DatiSessione, 'giaAvviata' | 'stato' | 'statoDal' | 'motivo'>, ultimo?: string): Sessione {
    return new Sessione({ ...d, giaAvviata: true, stato: 'da-riprendere', statoDal: ultimo ?? d.creataIl, motivo: undefined });
  }

  static ricostruisci(dati: DatiSessione): Sessione {
    return new Sessione(dati);
  }

  get id(): string { return this.dati.id; }
  get stato(): StatoSessione { return this.dati.stato; }
  get agente(): IdAgente { return this.dati.agente; }
  get istantanea(): DatiSessione { return this.dati; }

  /** Al prossimo avvio si riprende la conversazione invece di aprirne una nuova. */
  get riprendibile(): boolean { return eRiprendibile(this.dati.agente, this.dati.giaAvviata); }

  segnaAvviata(riportaStato: boolean, adesso: string, inAttesa?: string, interfaccia?: InterfacciaClaude): void {
    const stato = prossimoStato(this.dati.stato, { tipo: 'avviata', riportaStato, inAttesa }, true);
    this.dati = { ...this.dati, giaAvviata: true, stato, statoDal: adesso, motivo: stato === 'ti-aspetta' ? inAttesa : undefined, ...(interfaccia ? { interfaccia } : {}) };
  }

  /** Restituisce true se lo stato è cambiato. */
  applica(evento: EventoAgente, adesso: string): boolean {
    const nuovo = prossimoStato(this.dati.stato, evento, this.riprendibile);
    if (nuovo === this.dati.stato) return false;
    const motivo = nuovo === 'ti-aspetta' && evento.tipo === 'attesa' ? evento.motivo : undefined;
    this.dati = { ...this.dati, stato: nuovo, statoDal: adesso, motivo };
    return true;
  }

  /** Il nome è solo per chi guarda: la conversazione dell'agente e il suo id non cambiano. Il nome arriva già normalizzato. */
  /** Fissare una sessione archiviata la toglie dall'archivio: le due cose si escludono. */
  fissa(fissata: boolean): void {
    this.dati = { ...this.dati, fissata, archiviata: fissata ? false : this.dati.archiviata };
  }

  archivia(archiviata: boolean): void {
    this.dati = { ...this.dati, archiviata, fissata: archiviata ? false : this.dati.fissata };
  }

  /** Valgono dal prossimo avvio: un processo già partito tiene il suo ambiente. Arrivano già normalizzate. */
  impostaAmbiente(ambiente: ValoriAmbiente): void {
    this.dati = { ...this.dati, ambiente };
  }

  rinomina(nome: string): void {
    this.dati = { ...this.dati, nome, nomeAutomatico: false };
  }

  /** Una sessione creata senza nome prende quello del primo messaggio che lo dà; true se il nome è cambiato. */
  nominaDalMessaggio(testo: string): boolean {
    if (!this.dati.nomeAutomatico) return false;
    const nome = nomeDaMessaggio(testo);
    if (!nome) return false;
    this.dati = { ...this.dati, nome, nomeAutomatico: false };
    return true;
  }

  /** L'agente ha aperto un'altra conversazione mentre la sessione era viva (Claude Code: /clear): da qui in poi si riprende quella. */
  continuaIn(idConversazione: string): void {
    if (idConversazione !== this.dati.idConversazione) this.dati = { ...this.dati, idConversazione };
  }

  /** Il modello scelto a sessione aperta: vale anche al prossimo avvio. Arriva già normalizzato; vuoto = il predefinito dell'agente. */
  usaModello(modello: string): void {
    if (modello !== this.dati.modello) this.dati = { ...this.dati, modello };
  }

  /** La conversazione non c'è più: la prossima partenza ne apre una nuova, con un id nuovo. */
  ricomincia(idConversazione: string): void {
    this.dati = { ...this.dati, idConversazione, giaAvviata: false };
  }

  riapri(adesso: string): boolean {
    const nuovo = statoAllaRiapertura(this.dati.stato, this.riprendibile);
    if (nuovo === this.dati.stato) return false;
    this.dati = { ...this.dati, stato: nuovo, statoDal: adesso, motivo: undefined };
    return true;
  }
}
