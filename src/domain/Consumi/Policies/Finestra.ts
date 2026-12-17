/** La finestra di contesto di un modello, in token. Stima: i modelli con finestra estesa non si riconoscono dal nome. */
export function finestraDiContesto(modello: string | null): number {
  if (!modello) return 200_000;
  if (/\[1m\]|-1m\b/i.test(modello)) return 1_000_000;
  return 200_000;
}

/** Il nome leggibile di un modello Claude: «claude-opus-5-5» → «Opus 5.5». */
export function nomeModello(modello: string | null): string | null {
  if (!modello) return null;
  const m = /claude-(opus|sonnet|haiku|fable|mythos)-(\d+)-(\d+)/i.exec(modello);
  if (!m) return modello;
  const famiglia = m[1]!.charAt(0).toUpperCase() + m[1]!.slice(1).toLowerCase();
  return `${famiglia} ${m[2]}.${m[3]}`;
}
