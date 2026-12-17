import type { CategoriaHarness, VoceHarness } from '../Voce';

/** Stima grossolana: circa quattro caratteri per token. È una stima, e così va mostrata. */
export function stimaToken(caratteri: number): number {
  return Math.ceil(caratteri / 4);
}

export interface PesoAvvio {
  readonly totale: number;
  readonly perCategoria: Readonly<Partial<Record<CategoriaHarness, number>>>;
}

/** Il peso che le voci aggiungono al contesto a ogni avvio. Gli strumenti dei server MCP non sono contati. */
export function pesoAvvio(voci: readonly VoceHarness[]): PesoAvvio {
  const perCategoria: Partial<Record<CategoriaHarness, number>> = {};
  let totale = 0;
  for (const v of voci) {
    const t = stimaToken(v.caratteriAllAvvio);
    if (!t) continue;
    perCategoria[v.categoria] = (perCategoria[v.categoria] ?? 0) + t;
    totale += t;
  }
  return { totale, perCategoria };
}

/** Skill, agenti e comandi con lo stesso nome in ambiti diversi: l'agente ne vede uno solo, e non sempre quello atteso. */
export function nomiDoppi(voci: readonly VoceHarness[]): VoceHarness[] {
  const conta = new Map<string, number>();
  const chiave = (v: VoceHarness) => `${v.categoria}:${v.nome.toLowerCase()}`;
  for (const v of voci) if (v.categoria === 'skill' || v.categoria === 'agenti' || v.categoria === 'comandi') conta.set(chiave(v), (conta.get(chiave(v)) ?? 0) + 1);
  return voci.filter((v) => (conta.get(chiave(v)) ?? 0) > 1);
}
