/** Gli agenti che AI Lab sa avviare. Aggiungerne uno: un valore qui e un adattatore in infrastructure. */
export type IdAgente = 'claude' | 'codex' | 'shell';

export const AGENTI: readonly IdAgente[] = ['claude', 'codex', 'shell'];

export function eAgente(valore: string): valore is IdAgente {
  return (AGENTI as readonly string[]).includes(valore);
}

/** Solo Claude Code avvisa AI Lab di ogni cambio di stato (hook). Gli altri dicono soltanto se sono vivi. */
export function agenteRiportaStato(agente: IdAgente): boolean {
  return agente === 'claude';
}

/** Una conversazione si riprende solo se l'agente lo permette ed è stata avviata almeno una volta. */
export function eRiprendibile(agente: IdAgente, giaAvviata: boolean): boolean {
  return agente === 'claude' && giaAvviata;
}
