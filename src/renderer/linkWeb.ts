import type { ILink, Terminal } from '@xterm/xterm';

/** Indirizzi web in un testo: http e https. La punteggiatura in fondo (punto, virgola, parentesi chiusa senza la sua aperta) non ne fa parte. */
const URL = /\bhttps?:\/\/[^\s"'<>`]+/gi;

export function finisciUrl(u: string): string {
  let x = u.replace(/[.,;:!?]+$/, '');
  for (const [a, c] of [['(', ')'], ['[', ']'], ['{', '}']] as const) {
    while (x.endsWith(c) && x.split(a).length < x.split(c).length) x = x.slice(0, -1).replace(/[.,;:!?]+$/, '');
  }
  return x;
}

/** Il testo diviso in pezzi semplici e indirizzi web. */
export function pezziConLink(testo: string): { testo: string; url?: string }[] {
  const out: { testo: string; url?: string }[] = [];
  let da = 0;
  for (const m of testo.matchAll(URL)) {
    const u = finisciUrl(m[0]);
    if (!u.length) continue;
    if (m.index > da) out.push({ testo: testo.slice(da, m.index) });
    out.push({ testo: u, url: u });
    da = m.index + u.length;
  }
  if (da < testo.length) out.push({ testo: testo.slice(da) });
  return out;
}

/** Apre un indirizzo web nel browser di sistema (lo fa il processo principale, e solo per http, https e mailto). */
export const apriWeb = (url: string): void => { window.open(url, '_blank'); };

/** Gli indirizzi web nel terminale si aprono con un clic, come in VS Code. */
export function registraLinkWeb(term: Terminal) {
  return term.registerLinkProvider({
    provideLinks(y, fornisci) {
      const b = term.buffer.active;
      let inizio = y - 1;
      while (inizio > 0 && b.getLine(inizio)?.isWrapped) inizio--;
      let testo = '';
      for (let r = inizio, riga = b.getLine(r); riga && (r === inizio || riga.isWrapped); riga = b.getLine(++r)) testo += riga.translateToString(false, 0, term.cols);
      if (testo.length > 4000) return fornisci(undefined);
      const cella = (i: number) => ({ x: (i % term.cols) + 1, y: inizio + Math.floor(i / term.cols) + 1 });
      const out: ILink[] = [];
      let i = 0;
      for (const p of pezziConLink(testo)) {
        if (p.url) {
          const a = cella(i), z = cella(i + p.testo.length - 1);
          if (a.y <= y && z.y >= y) out.push({ range: { start: a, end: z }, text: p.url, decorations: { underline: true, pointerCursor: true }, activate: () => apriWeb(p.url!) });
        }
        i += p.testo.length;
      }
      fornisci(out.length ? out : undefined);
    },
  });
}
