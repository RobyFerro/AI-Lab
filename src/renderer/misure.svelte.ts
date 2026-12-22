/** Le misure dei pannelli trascinabili (come in VS Code). Si ricordano fra un'apertura e l'altra. */
export interface Misura { readonly predefinita: number; readonly min: number; readonly max: number }
export const MISURE = {
  albero: { predefinita: 272, min: 200, max: 560 },
  destro: { predefinita: 320, min: 240, max: 720 },
  cronologia: { predefinita: 240, min: 120, max: 640 },
  gitCommit: { predefinita: 360, min: 260, max: 720 },
  gitCronologia: { predefinita: 280, min: 140, max: 720 },
  dettaglio: { predefinita: 216, min: 100, max: 640 },
  laterale: { predefinita: 290, min: 220, max: 640 },
  browser: { predefinita: 560, min: 320, max: 1600 },
} as const satisfies Record<string, Misura>;
export type NomeMisura = keyof typeof MISURE;

const CHIAVE = 'ailab.misure';
function lette(): Partial<Record<NomeMisura, number>> {
  try { return JSON.parse(localStorage.getItem(CHIAVE) ?? '{}') as Partial<Record<NomeMisura, number>>; } catch { return {}; }
}
export const misure = $state<Record<NomeMisura, number>>(
  Object.fromEntries((Object.keys(MISURE) as NomeMisura[]).map((k) => { const v = lette()[k]; const m = MISURE[k]; return [k, typeof v === 'number' && v >= m.min && v <= m.max ? v : m.predefinita]; })) as Record<NomeMisura, number>,
);
export function imposta(nome: NomeMisura, valore: number): void {
  const m = MISURE[nome];
  misure[nome] = Math.round(Math.min(m.max, Math.max(m.min, valore)));
  localStorage.setItem(CHIAVE, JSON.stringify(misure));
}
export function predefinita(nome: NomeMisura): void { imposta(nome, MISURE[nome].predefinita); }
