import { ambienteDaTesto, componiAmbiente, type OpzioneClaude, type ValoriAmbiente } from '../../domain/Ambiente/Policies/OpzioniClaude';
import type { Sessione } from '../../domain/Sessioni/Aggregates/Sessione';
import type { Porte } from '../Porte';

/** Dove si impostano le opzioni di Claude: per tutto AI Lab, per un progetto, per una sessione. */
export type LivelloAmbiente = { readonly tipo: 'ailab' } | { readonly tipo: 'progetto'; readonly id: string } | { readonly tipo: 'sessione'; readonly id: string };

/** La chiave delle preferenze con il livello di AI Lab (JSON). */
export const CHIAVE_AMBIENTE = 'ambiente.claude';

export interface AmbienteVista {
  readonly catalogo: readonly OpzioneClaude[];
  /** I valori di questo livello. */
  readonly valori: ValoriAmbiente;
  /** Cosa arriva dai livelli sopra, e da quale. */
  readonly ereditati: Readonly<Record<string, { readonly valore: string | null; readonly da: 'AI Lab' | 'progetto' }>>;
}

export function ambienteAiLab(p: Porte): ValoriAmbiente {
  return ambienteDaTesto(p.repositoryPreferenze.leggi()[CHIAVE_AMBIENTE]);
}

/** L'ambiente effettivo di una sessione: AI Lab, poi il progetto, poi la sessione. */
export function ambienteDellaSessione(p: Porte, s: Sessione): ValoriAmbiente {
  const progetto = p.repositoryProgetti.trova(s.istantanea.idProgetto);
  return componiAmbiente(ambienteAiLab(p), progetto?.dati.ambiente, s.istantanea.ambiente);
}

export function ereditati(sopra: readonly [ValoriAmbiente | undefined, 'AI Lab' | 'progetto'][]): AmbienteVista['ereditati'] {
  const out: Record<string, { valore: string | null; da: 'AI Lab' | 'progetto' }> = {};
  for (const [valori, da] of sopra) if (valori) for (const [k, v] of Object.entries(valori)) out[k] = { valore: v, da };
  return out;
}
