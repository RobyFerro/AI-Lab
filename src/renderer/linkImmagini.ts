import type { IBufferLine, ILink, Terminal } from '@xterm/xterm';

/** Percorsi di immagini nel testo del terminale: assoluti (C:\\…, /…) o relativi alla cartella della sessione. */
const PERCORSO = /(?:[A-Za-z]:[\\/]|\.{1,2}[\\/]|[\\/])?(?:[^\s"'<>|:*?\\/]+[\\/])*[^\s"'<>|:*?\\/]+\.(?:png|jpe?g|gif|webp|bmp|svg)(?![\w.])/gi;

export interface Bersaglio { percorso: string; x: number; y: number }

/** Una riga logica può occupare più righe del terminale (a capo automatico): la ricompone e sa riportare un indice alla cella. */
function rigaLogica(term: Terminal, y: number): { testo: string; inizio: number } | undefined {
  const b = term.buffer.active;
  let inizio = y;
  while (inizio > 0 && b.getLine(inizio)?.isWrapped) inizio--;
  let testo = '';
  let r = inizio;
  let riga: IBufferLine | undefined;
  while ((riga = b.getLine(r)) && (r === inizio || riga.isWrapped)) { testo += riga.translateToString(false, 0, term.cols); r++; }
  return { testo: testo.trimEnd(), inizio };
}

export function registraLinkImmagini(term: Terminal, suPassa: (b: Bersaglio | null) => void, suApri: (percorso: string) => void) {
  return term.registerLinkProvider({
    provideLinks(y, fornisci) {
      const l = rigaLogica(term, y - 1);
      // Righe lunghissime senza spazi (file minificati, base64): non si cercano percorsi, per non bloccare l'interfaccia.
      if (!l || l.testo.length > 4000) return fornisci(undefined);
      const out: ILink[] = [];
      const cella = (i: number) => ({ x: (i % term.cols) + 1, y: l.inizio + Math.floor(i / term.cols) + 1 });
      for (const m of l.testo.matchAll(PERCORSO)) {
        const a = cella(m.index), z = cella(m.index + m[0].length - 1);
        if (a.y > y || z.y < y) continue;
        const percorso = m[0];
        out.push({
          range: { start: a, end: z },
          text: percorso,
          decorations: { underline: true, pointerCursor: true },
          activate: () => suApri(percorso),
          hover: (e) => suPassa({ percorso, x: e.clientX, y: e.clientY }),
          leave: () => suPassa(null),
        });
      }
      fornisci(out.length ? out : undefined);
    },
  });
}
