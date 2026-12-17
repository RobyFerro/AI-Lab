import type { Progetto } from '../../domain/Progetti/Aggregates/Progetto';

export interface ProgettoVista {
  readonly id: string;
  readonly nome: string;
  readonly cartella: string;
  readonly haGit: boolean;
  readonly agentePredefinito: string;
  readonly modello: string;
  readonly doveLavorano: string;
  readonly comandoPreparazione: string;
  readonly note: string;
}

export function vistaProgetto(p: Progetto): ProgettoVista {
  const d = p.dati;
  return { id: d.id, nome: d.nome, cartella: d.cartella, haGit: d.haGit, agentePredefinito: d.agentePredefinito, modello: d.modello, doveLavorano: d.doveLavorano, comandoPreparazione: d.comandoPreparazione, note: d.note };
}
