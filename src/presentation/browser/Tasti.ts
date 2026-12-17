/** Dalla scrittura dei tasti usata dagli strumenti (es. "ctrl+a", "Enter", "shift+Tab Tab") agli eventi da inviare alla pagina. */
export interface Tasto {
  readonly key: string;
  readonly code: string;
  readonly windowsVirtualKeyCode: number;
  /** Testo prodotto (solo per i tasti che scrivono, senza Ctrl o Alt). */
  readonly text?: string;
  /** Alt=1, Ctrl=2, Meta=4, Shift=8 (come nel protocollo di Chrome). */
  readonly modifiers: number;
}

const MODIFICATORI: Record<string, number> = { alt: 1, option: 1, ctrl: 2, control: 2, meta: 4, cmd: 4, command: 4, win: 4, super: 4, shift: 8 };

const SPECIALI: Record<string, [string, string, number]> = {
  enter: ['Enter', 'Enter', 13], return: ['Enter', 'Enter', 13], tab: ['Tab', 'Tab', 9], escape: ['Escape', 'Escape', 27], esc: ['Escape', 'Escape', 27],
  backspace: ['Backspace', 'Backspace', 8], delete: ['Delete', 'Delete', 46], del: ['Delete', 'Delete', 46], insert: ['Insert', 'Insert', 45],
  space: [' ', 'Space', 32], arrowup: ['ArrowUp', 'ArrowUp', 38], up: ['ArrowUp', 'ArrowUp', 38], arrowdown: ['ArrowDown', 'ArrowDown', 40], down: ['ArrowDown', 'ArrowDown', 40],
  arrowleft: ['ArrowLeft', 'ArrowLeft', 37], left: ['ArrowLeft', 'ArrowLeft', 37], arrowright: ['ArrowRight', 'ArrowRight', 39], right: ['ArrowRight', 'ArrowRight', 39],
  home: ['Home', 'Home', 36], end: ['End', 'End', 35], pageup: ['PageUp', 'PageUp', 33], pagedown: ['PageDown', 'PageDown', 34],
};
for (let i = 1; i <= 12; i++) SPECIALI['f' + i] = ['F' + i, 'F' + i, 111 + i];

const PUNTEGGIATURA: Record<string, [string, number]> = {
  '-': ['Minus', 189], '=': ['Equal', 187], '[': ['BracketLeft', 219], ']': ['BracketRight', 221], ';': ['Semicolon', 186], "'": ['Quote', 222],
  ',': ['Comma', 188], '.': ['Period', 190], '/': ['Slash', 191], '\\': ['Backslash', 220], '`': ['Backquote', 192],
};

/** Una combinazione ("ctrl+shift+t"). null se il tasto non si riconosce. */
export function combinazione(testo: string): Tasto | null {
  // "+" da solo o in coda ("ctrl++") è il tasto più.
  const parti = testo === '+' ? ['+'] : testo.endsWith('++') ? [...testo.slice(0, -2).split('+'), '+'] : testo.split('+');
  if (parti.some((p) => p === '')) return null;
  const nome = parti.pop() ?? '';
  let modifiers = 0;
  for (const p of parti) { const m = MODIFICATORI[p.toLowerCase()]; if (m === undefined) return null; modifiers |= m; }
  const scrive = (modifiers & 3) === 0;
  const s = SPECIALI[nome.toLowerCase()];
  if (s) return { key: s[0], code: s[1], windowsVirtualKeyCode: s[2], modifiers, ...(scrive && (s[0] === 'Enter' ? { text: '\r' } : s[0] === ' ' ? { text: ' ' } : {})) };
  if (MODIFICATORI[nome.toLowerCase()] !== undefined && parti.length === 0) {
    const n = nome.toLowerCase();
    const k = n === 'shift' ? ['Shift', 'ShiftLeft', 16] : n === 'alt' || n === 'option' ? ['Alt', 'AltLeft', 18] : n === 'ctrl' || n === 'control' ? ['Control', 'ControlLeft', 17] : ['Meta', 'MetaLeft', 91];
    return { key: k[0] as string, code: k[1] as string, windowsVirtualKeyCode: k[2] as number, modifiers };
  }
  if ([...nome].length !== 1) return null;
  const maiuscola = (modifiers & 8) !== 0;
  const c = nome;
  if (/[a-z]/i.test(c)) {
    const key = maiuscola ? c.toUpperCase() : c.toLowerCase();
    return { key: (modifiers & 3) ? c.toLowerCase() : key, code: 'Key' + c.toUpperCase(), windowsVirtualKeyCode: c.toUpperCase().charCodeAt(0), modifiers, ...(scrive ? { text: key } : {}) };
  }
  if (/[0-9]/.test(c)) return { key: c, code: 'Digit' + c, windowsVirtualKeyCode: c.charCodeAt(0), modifiers, ...(scrive ? { text: c } : {}) };
  const p = PUNTEGGIATURA[c];
  return { key: c, code: p ? p[0] : '', windowsVirtualKeyCode: p ? p[1] : 0, modifiers, ...(scrive ? { text: c } : {}) };
}

/** Una sequenza separata da spazi ("Tab Tab Enter"). Restituisce il primo tasto non riconosciuto come errore. */
export function sequenza(testo: string): { tasti: Tasto[] } | { errore: string } {
  const tasti: Tasto[] = [];
  for (const parola of testo.trim().split(/\s+/).filter(Boolean)) {
    const t = combinazione(parola);
    if (!t) return { errore: parola };
    tasti.push(t);
  }
  return { tasti };
}

/** Modificatori scritti come "ctrl+shift" (per i clic). */
export function modificatori(testo: string | undefined): number {
  if (!testo) return 0;
  return testo.split('+').reduce((m, p) => m | (MODIFICATORI[p.trim().toLowerCase()] ?? 0), 0);
}
