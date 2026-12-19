import type { Sessione } from '../../domain/Sessioni/Aggregates/Sessione';

export interface SessioneVista {
  readonly id: string;
  readonly idProgetto: string;
  readonly nome: string;
  readonly agente: string;
  readonly cartella: string;
  readonly stato: string;
  readonly statoDal: string;
  readonly motivo: string | null;
  readonly riprendibile: boolean;
  readonly idConversazione: string;
  readonly modello: string;
  readonly argomenti: string;
  readonly creataIl: string;
  readonly fissata: boolean;
  readonly archiviata: boolean;
  /** Con quale interfaccia è partita l'ultima volta: vale per la sessione viva. */
  readonly interfaccia: 'terminale' | 'chat';
}

export function vistaSessione(s: Sessione): SessioneVista {
  const d = s.istantanea;
  return {
    id: d.id, idProgetto: d.idProgetto, nome: d.nome, agente: d.agente, cartella: d.cartella, stato: d.stato,
    statoDal: d.statoDal, motivo: d.motivo ?? null, riprendibile: s.riprendibile, idConversazione: d.idConversazione, modello: d.modello, argomenti: d.argomenti, creataIl: d.creataIl, fissata: d.fissata === true, archiviata: d.archiviata === true, interfaccia: d.interfaccia ?? 'terminale',
  };
}
