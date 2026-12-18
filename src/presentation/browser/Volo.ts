/**
 * Il viaggio del puntatore dell'agente verso un punto. La pagina lo anima da sé; qui se ne tiene il conto per sapere
 * dov'è a metà strada quando la pagina cambia sotto di lui: nella pagina nuova riparte da lì, invece di comparire già arrivato.
 */
export interface Punto { x: number; y: number }
export interface Volo { da: Punto; a: Punto; inizio: number; ms: number }

type Curva = readonly [number, number, number, number];
// Le stesse curve che ScriptPagina dà ai due assi. Là sono stringhe CSS scritte per esteso: il codice che gira nella pagina non può importare da qui.
export const CURVA_X: Curva = [0.3, 0.75, 0.25, 1];
export const CURVA_Y: Curva = [0.45, 0.2, 0.2, 1];

/** Il valore di una cubic-bezier CSS al progresso u (da 0 a 1). */
export function curva([x1, y1, x2, y2]: Curva, u: number): number {
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  const bezier = (p1: number, p2: number, t: number) => 3 * (1 - t) * (1 - t) * t * p1 + 3 * (1 - t) * t * t * p2 + t * t * t;
  let basso = 0;
  let alto = 1;
  for (let i = 0; i < 24; i++) {
    const t = (basso + alto) / 2;
    if (bezier(x1, x2, t) < u) basso = t; else alto = t;
  }
  return bezier(y1, y2, (basso + alto) / 2);
}

/** Il viaggio è ancora in corso all'istante dato. */
export function inViaggio(v: Volo, adesso: number): boolean {
  return adesso < v.inizio + v.ms;
}

/** Dov'è il puntatore all'istante dato. */
export function doveSta(v: Volo, adesso: number): Punto {
  const u = v.ms > 0 ? (adesso - v.inizio) / v.ms : 1;
  return {
    x: Math.round(v.da.x + (v.a.x - v.da.x) * curva(CURVA_X, u)),
    y: Math.round(v.da.y + (v.a.y - v.da.y) * curva(CURVA_Y, u)),
  };
}
