/**
 * I passi di browser_act: una riga per azione, come le righe di comando di Freefall.
 * Un bersaglio è un ref di read_page (ref_12) o un punto in pixel dell'ultima schermata (340,120).
 */
export type Bersaglio = { readonly ref: string } | { readonly x: number; readonly y: number };
export type Direzione = 'up' | 'down' | 'left' | 'right';

export type Passo =
  | { readonly verbo: 'click'; readonly bersaglio: Bersaglio; readonly volte: 1 | 2 | 3; readonly tasto: 'left' | 'right' }
  | { readonly verbo: 'hover'; readonly bersaglio: Bersaglio }
  | { readonly verbo: 'type'; readonly bersaglio?: Bersaglio; readonly testo: string }
  | { readonly verbo: 'press'; readonly tasti: string; readonly volte: number }
  | { readonly verbo: 'select'; readonly ref: string; readonly valore: string }
  | { readonly verbo: 'check' | 'uncheck'; readonly ref: string }
  | { readonly verbo: 'scroll'; readonly direzione: Direzione; readonly quanto: number; readonly bersaglio?: Bersaglio }
  | { readonly verbo: 'navigate'; readonly url: string }
  | { readonly verbo: 'wait'; readonly ms: number }
  | { readonly verbo: 'wait_for'; readonly testo: string; readonly ms: number };

export const PASSI_MASSIMI = 20;
export const ATTESA_MASSIMA = 5000;
export const ATTESA_TESTO_MASSIMA = 15000;

/** La grammatica, come la legge l'agente nella descrizione dello strumento. */
export const GRAMMATICA = [
  'click T [right] [x2|x3]   (T = ref_N from read_page/find/browser_act, or X,Y in screenshot pixels)',
  'double T',
  'hover T',
  'type T "text"             (focuses T and replaces its text; type "text" types into the focused field; \\n is a new line)',
  'press KEYS [xN]           (e.g. press Enter, press ctrl+a, press "shift+Tab Tab")',
  'select ref_N "option"     (option text or value)',
  'check ref_N | uncheck ref_N',
  'scroll up|down|left|right [N] [T]',
  'navigate URL | navigate back | navigate forward',
  'wait MS                   (max 5000)',
  'wait_for "text" [MS]      (until the text is on the page; default and max 15000)',
].join('\n');

/** Divide una riga in parole; le virgolette doppie tengono insieme il testo (con \" e \\ come in JSON). */
export function parole(riga: string): string[] | { errore: string } {
  const p = paroleCitate(riga);
  return 'errore' in p ? p : p.map((x) => x.testo);
}

function paroleCitate(riga: string): { testo: string; citata: boolean }[] | { errore: string } {
  const out: { testo: string; citata: boolean }[] = [];
  const re = /"((?:[^"\\]|\\.)*)"|(\S+)/g;
  let m: RegExpExecArray | null;
  let fine = 0;
  while ((m = re.exec(riga))) {
    if (riga.slice(fine, m.index).trim()) return { errore: 'unbalanced quotes' };
    fine = m.index + m[0].length;
    if (m[1] !== undefined) {
      try { out.push({ testo: JSON.parse('"' + m[1] + '"') as string, citata: true }); } catch { return { errore: 'invalid escape in quoted text' }; }
    } else {
      if (m[2]!.includes('"')) return { errore: 'unbalanced quotes' };
      out.push({ testo: m[2]!, citata: false });
    }
  }
  return out;
}

export function leggiBersaglio(t: string | undefined): Bersaglio | undefined {
  if (!t) return undefined;
  const r = /^ref_(\d+)$/.exec(t);
  if (r) return { ref: 'ref_' + r[1] };
  const p = /^(\d+(?:\.\d+)?),(\d+(?:\.\d+)?)$/.exec(t);
  if (p) return { x: Number(p[1]), y: Number(p[2]) };
  return undefined;
}

const DIREZIONI: readonly Direzione[] = ['up', 'down', 'left', 'right'];
const RIPETI = /^x(\d+)$/;

/** Una riga → un passo, o il motivo per cui non si capisce. */
export function leggiPasso(riga: string): Passo | { errore: string } {
  const p = paroleCitate(riga.trim());
  if ('errore' in p) return p;
  const [verbo, ...resto] = p.map((x) => x.testo);
  if (!verbo) return { errore: 'empty step' };
  const bersaglio = () => leggiBersaglio(resto[0]);
  const serveBersaglio = 'needs a target: ref_N or X,Y';
  switch (verbo.toLowerCase()) {
    case 'click': {
      const b = bersaglio();
      if (!b) return { errore: 'click ' + serveBersaglio };
      let tasto: 'left' | 'right' = 'left';
      let n = 1;
      for (const o of resto.slice(1)) {
        if (o === 'right') tasto = 'right';
        else if (o === 'x2' || o === 'x3') n = Number(o[1]);
        else return { errore: 'click: unknown option ' + o };
      }
      return { verbo: 'click', bersaglio: b, volte: n as 1 | 2 | 3, tasto };
    }
    case 'double': {
      const b = bersaglio();
      return b && resto.length === 1 ? { verbo: 'click', bersaglio: b, volte: 2, tasto: 'left' } : { errore: 'double ' + serveBersaglio };
    }
    case 'hover': {
      const b = bersaglio();
      return b && resto.length === 1 ? { verbo: 'hover', bersaglio: b } : { errore: 'hover ' + serveBersaglio };
    }
    case 'type': {
      if (resto.length === 1 && (p[1]!.citata || !leggiBersaglio(resto[0]))) return { verbo: 'type', testo: resto[0]! };
      const b = bersaglio();
      if (resto.length === 2 && b) return { verbo: 'type', bersaglio: b, testo: resto[1]! };
      return { errore: 'type needs "text", or a target and "text"' };
    }
    case 'press': {
      const ultimo = resto[resto.length - 1] ?? '';
      const ripeti = RIPETI.exec(ultimo);
      const n = ripeti ? Number(ripeti[1]) : 1;
      const tasti = (ripeti ? resto.slice(0, -1) : resto).join(' ').trim();
      if (!tasti) return { errore: 'press needs keys, e.g. press Enter' };
      if (!(n >= 1 && n <= 50)) return { errore: 'press: repeat must be x1 to x50' };
      return { verbo: 'press', tasti, volte: n };
    }
    case 'select': {
      const b = bersaglio();
      if (!b || !('ref' in b) || resto.length !== 2) return { errore: 'select needs ref_N and "option"' };
      return { verbo: 'select', ref: b.ref, valore: resto[1]! };
    }
    case 'check':
    case 'uncheck': {
      const b = bersaglio();
      if (!b || !('ref' in b) || resto.length !== 1) return { errore: verbo + ' needs ref_N' };
      return { verbo: verbo.toLowerCase() as 'check' | 'uncheck', ref: b.ref };
    }
    case 'scroll': {
      const direzione = resto[0] as Direzione;
      if (!DIREZIONI.includes(direzione)) return { errore: 'scroll needs up, down, left or right' };
      let quanto = 3;
      let i = 1;
      if (resto[i] !== undefined && /^\d+$/.test(resto[i]!)) { quanto = Number(resto[i]); i++; }
      if (!(quanto >= 1 && quanto <= 50)) return { errore: 'scroll amount must be 1 to 50' };
      const b = leggiBersaglio(resto[i]);
      if (resto[i] !== undefined && !b) return { errore: 'scroll: target must be ref_N or X,Y' };
      if (resto.length > i + 1) return { errore: 'scroll: too many words' };
      return b ? { verbo: 'scroll', direzione, quanto, bersaglio: b } : { verbo: 'scroll', direzione, quanto };
    }
    case 'navigate':
    case 'goto':
      return resto.length === 1 ? { verbo: 'navigate', url: resto[0]! } : { errore: 'navigate needs one URL, back or forward' };
    case 'wait': {
      if (resto.length !== 1 || !/^\d+$/.test(resto[0]!)) return { errore: 'wait needs milliseconds, e.g. wait 500' };
      return { verbo: 'wait', ms: Math.min(Number(resto[0]), ATTESA_MASSIMA) };
    }
    case 'wait_for': {
      if (!resto[0] || resto.length > 2 || (resto[1] !== undefined && !/^\d+$/.test(resto[1]))) return { errore: 'wait_for needs "text" and optional milliseconds' };
      return { verbo: 'wait_for', testo: resto[0], ms: Math.min(resto[1] !== undefined ? Number(resto[1]) : ATTESA_TESTO_MASSIMA, ATTESA_TESTO_MASSIMA) };
    }
    default:
      return { errore: 'unknown command ' + verbo };
  }
}

/** Gli elementi interattivi di una pagina prima o dopo i passi (righe come quelle di read_page con filter interactive). */
export interface Istantanea { readonly url: string; readonly titolo: string; readonly righe: readonly string[]; /** Il testo visibile della pagina (l'inizio). */ readonly testo?: string }

/** Quanto testo di una pagina nuova entra nella risposta, e quante righe di testo comparso sulla stessa pagina. */
const TESTO_PAGINA_NUOVA = 1200;
const RIGHE_COMPARSE = 12;
const accorcia = (r: string, n = 240) => (r.length > n ? r.slice(0, n) + '…' : r);

/** Cosa è cambiato dopo i passi: la pagina nuova per intero, oppure solo le righe nuove o cambiate. */
export function differenza(prima: Istantanea | null, dopo: Istantanea | null, massimo = 60): string {
  if (!dopo) return 'Could not read the page after the steps: use read_page.';
  const testa = 'Page: "' + dopo.titolo + '" ' + dopo.url;
  if (!prima || prima.url !== dopo.url) {
    const t = dopo.testo ?? '';
    const testoNuovo = t ? '\nText:\n' + (t.length > TESTO_PAGINA_NUOVA ? t.slice(0, TESTO_PAGINA_NUOVA) + '… [cut: get_page_text has the rest]' : t) : '';
    return testa + ' (new page)' + testoNuovo + '\nInteractive elements:\n' + (dopo.righe.join('\n') || '(none)');
  }
  // Sulla stessa pagina conta anche il testo comparso: un errore di convalida, un esito, un risultato.
  const righePrima = new Set((prima.testo ?? '').split('\n'));
  const comparse = dopo.testo === undefined || prima.testo === undefined ? [] : dopo.testo.split('\n').filter((r) => r.trim() && !righePrima.has(r));
  const testoComparso = comparse.length ? '\nNew text on the page' + (comparse.length > RIGHE_COMPARSE ? ' (first ' + RIGHE_COMPARSE + ' lines of ' + comparse.length + ')' : '') + ':\n' + comparse.slice(0, RIGHE_COMPARSE).map((r) => accorcia(r)).join('\n') : '';
  const visti = new Set(prima.righe);
  const ora = new Set(dopo.righe);
  const nuove = dopo.righe.filter((r) => !visti.has(r));
  const sparite = prima.righe.filter((r) => !ora.has(r)).length;
  if (!nuove.length && !sparite) return testa + ' (same page)\nNo change in the interactive elements.' + testoComparso;
  return testa + ' (same page)\nNew or changed interactive elements' + (nuove.length > massimo ? ' (first ' + massimo + ' of ' + nuove.length + ')' : '') + ':\n'
    + (nuove.slice(0, massimo).join('\n') || '(none)') + (sparite ? '\n' + sparite + ' element(s) gone or changed.' : '') + testoComparso;
}

/** Un passo usa un ref? Dopo un cambio di pagina quei passi non si eseguono: il ref indicherebbe la pagina vecchia. */
export function usaRef(p: Passo): boolean {
  if (p.verbo === 'select' || p.verbo === 'check' || p.verbo === 'uncheck') return true;
  const b = 'bersaglio' in p ? p.bersaglio : undefined;
  return !!b && 'ref' in b;
}
