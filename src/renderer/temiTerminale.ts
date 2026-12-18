import type { ITerminalOptions } from '@xterm/xterm';
import type { TemaTerminaleDto, TerminaleDto } from '../presentation/contracts/api';

export interface Tema {
  /** Il nome proprio del tema; la variante («scuro», «chiaro») si traduce a parte, nei cataloghi delle lingue. */
  readonly nome: string;
  readonly variante?: 'scuro' | 'chiaro';
  readonly sfondo: string;
  readonly testo: string;
  readonly cursore: string;
  readonly selezione: string;
  /** I 16 colori ANSI: nero, rosso, verde, giallo, blu, magenta, ciano, bianco, poi le versioni brillanti. */
  readonly ansi: readonly string[];
  readonly chiaro: boolean;
}

/** I colori dei temi del terminale. I nomi ammessi li decide il dominio (TEMI_TERMINALE): un test controlla che coincidano. */
export const TEMI: Record<TemaTerminaleDto, Tema> = {
  'ailab-scuro': {
    nome: 'AI Lab',
    variante: 'scuro',
    sfondo: '#1e1f22',
    testo: '#dfe1e5',
    cursore: '#dfe1e5',
    selezione: '#2e436e',
    ansi: [
      '#2e3436',
      '#cc0000',
      '#4e9a06',
      '#c4a000',
      '#3465a4',
      '#75507b',
      '#06989a',
      '#d3d7cf',
      '#555753',
      '#ef2929',
      '#8ae234',
      '#fce94f',
      '#729fcf',
      '#ad7fa8',
      '#34e2e2',
      '#eeeeec'
    ],
    chiaro: false
  },
  'ailab-chiaro': {
    nome: 'AI Lab',
    variante: 'chiaro',
    sfondo: '#ffffff',
    testo: '#1f2328',
    cursore: '#1f2328',
    selezione: '#b6d3ff',
    ansi: [
      '#24292f',
      '#cf222e',
      '#116329',
      '#4d2d00',
      '#0969da',
      '#8250df',
      '#1b7c83',
      '#6e7781',
      '#57606a',
      '#a40e26',
      '#1a7f37',
      '#633c01',
      '#218bff',
      '#a475f9',
      '#3192aa',
      '#8c959f'
    ],
    chiaro: true
  },
  dracula: {
    nome: 'Dracula',
    sfondo: '#282a36',
    testo: '#f8f8f2',
    cursore: '#f8f8f2',
    selezione: '#44475a',
    ansi: [
      '#21222c',
      '#ff5555',
      '#50fa7b',
      '#f1fa8c',
      '#bd93f9',
      '#ff79c6',
      '#8be9fd',
      '#f8f8f2',
      '#6272a4',
      '#ff6e6e',
      '#69ff94',
      '#ffffa5',
      '#d6acff',
      '#ff92df',
      '#a4ffff',
      '#ffffff'
    ],
    chiaro: false
  },
  'one-dark': {
    nome: 'One Dark',
    sfondo: '#282c34',
    testo: '#abb2bf',
    cursore: '#528bff',
    selezione: '#3e4451',
    ansi: [
      '#282c34',
      '#e06c75',
      '#98c379',
      '#e5c07b',
      '#61afef',
      '#c678dd',
      '#56b6c2',
      '#abb2bf',
      '#5c6370',
      '#e06c75',
      '#98c379',
      '#e5c07b',
      '#61afef',
      '#c678dd',
      '#56b6c2',
      '#ffffff'
    ],
    chiaro: false
  },
  'tokyo-night': {
    nome: 'Tokyo Night',
    sfondo: '#1a1b26',
    testo: '#c0caf5',
    cursore: '#c0caf5',
    selezione: '#33467c',
    ansi: [
      '#15161e',
      '#f7768e',
      '#9ece6a',
      '#e0af68',
      '#7aa2f7',
      '#bb9af7',
      '#7dcfff',
      '#a9b1d6',
      '#414868',
      '#f7768e',
      '#9ece6a',
      '#e0af68',
      '#7aa2f7',
      '#bb9af7',
      '#7dcfff',
      '#c0caf5'
    ],
    chiaro: false
  },
  nord: {
    nome: 'Nord',
    sfondo: '#2e3440',
    testo: '#d8dee9',
    cursore: '#d8dee9',
    selezione: '#434c5e',
    ansi: [
      '#3b4252',
      '#bf616a',
      '#a3be8c',
      '#ebcb8b',
      '#81a1c1',
      '#b48ead',
      '#88c0d0',
      '#e5e9f0',
      '#4c566a',
      '#bf616a',
      '#a3be8c',
      '#ebcb8b',
      '#81a1c1',
      '#b48ead',
      '#8fbcbb',
      '#eceff4'
    ],
    chiaro: false
  },
  'gruvbox-scuro': {
    nome: 'Gruvbox',
    variante: 'scuro',
    sfondo: '#282828',
    testo: '#ebdbb2',
    cursore: '#ebdbb2',
    selezione: '#504945',
    ansi: [
      '#282828',
      '#cc241d',
      '#98971a',
      '#d79921',
      '#458588',
      '#b16286',
      '#689d6a',
      '#a89984',
      '#928374',
      '#fb4934',
      '#b8bb26',
      '#fabd2f',
      '#83a598',
      '#d3869b',
      '#8ec07c',
      '#ebdbb2'
    ],
    chiaro: false
  },
  monokai: {
    nome: 'Monokai',
    sfondo: '#272822',
    testo: '#f8f8f2',
    cursore: '#f8f8f0',
    selezione: '#49483e',
    ansi: [
      '#272822',
      '#f92672',
      '#a6e22e',
      '#f4bf75',
      '#66d9ef',
      '#ae81ff',
      '#a1efe4',
      '#f8f8f2',
      '#75715e',
      '#f92672',
      '#a6e22e',
      '#f4bf75',
      '#66d9ef',
      '#ae81ff',
      '#a1efe4',
      '#f9f8f5'
    ],
    chiaro: false
  },
  'solarized-scuro': {
    nome: 'Solarized',
    variante: 'scuro',
    sfondo: '#002b36',
    testo: '#839496',
    cursore: '#93a1a1',
    selezione: '#073642',
    ansi: [
      '#073642',
      '#dc322f',
      '#859900',
      '#b58900',
      '#268bd2',
      '#d33682',
      '#2aa198',
      '#eee8d5',
      '#002b36',
      '#cb4b16',
      '#586e75',
      '#657b83',
      '#839496',
      '#6c71c4',
      '#93a1a1',
      '#fdf6e3'
    ],
    chiaro: false
  },
  'solarized-chiaro': {
    nome: 'Solarized',
    variante: 'chiaro',
    sfondo: '#fdf6e3',
    testo: '#657b83',
    cursore: '#586e75',
    selezione: '#eee8d5',
    ansi: [
      '#073642',
      '#dc322f',
      '#859900',
      '#b58900',
      '#268bd2',
      '#d33682',
      '#2aa198',
      '#eee8d5',
      '#002b36',
      '#cb4b16',
      '#586e75',
      '#657b83',
      '#839496',
      '#6c71c4',
      '#93a1a1',
      '#fdf6e3'
    ],
    chiaro: true
  }
};

const NOMI_ANSI = ['black', 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white'] as const;

/** Il carattere scelto (nomi separati da virgole), poi quelli di AI Lab. */
export function famiglia(scelto: string): string {
  const nomi = scelto.split(',').map((n) => n.trim()).filter(Boolean).map((n) => `'${n}'`);
  return [...nomi, "'JetBrains Mono'", 'Consolas', 'monospace'].join(', ');
}

const PESO = { leggero: '300', normale: 'normal', medio: '500' } as const;
const PESO_GRASSETTO = { leggero: '600', normale: 'bold', medio: 'bold' } as const;
const CURSORE = { blocco: 'block', barra: 'bar', sottolineato: 'underline' } as const;

/** Le opzioni di xterm per un profilo: le stesse per i terminali delle sessioni e per l'anteprima. */
export function opzioniXterm(t: TerminaleDto): ITerminalOptions {
  const tema = TEMI[t.tema] ?? TEMI['ailab-scuro'];
  const ansi: Record<string, string> = {};
  tema.ansi.forEach((c, i) => { const n = NOMI_ANSI[i % 8]!; ansi[i < 8 ? n : 'bright' + n[0]!.toUpperCase() + n.slice(1)] = c; });
  return {
    fontFamily: famiglia(t.carattere),
    fontSize: t.dimensione,
    fontWeight: PESO[t.peso],
    fontWeightBold: PESO_GRASSETTO[t.peso],
    lineHeight: t.interlinea,
    letterSpacing: t.spaziatura,
    cursorStyle: CURSORE[t.cursore],
    cursorBlink: t.lampeggio,
    scrollback: t.storico,
    drawBoldTextInBrightColors: t.grassettoBrillante,
    minimumContrastRatio: t.contrasto,
    theme: { background: tema.sfondo, foreground: tema.testo, cursor: tema.cursore, cursorAccent: tema.sfondo, selectionBackground: tema.selezione, ...ansi },
  };
}

/** Il profilo predefinito, finché le preferenze non sono lette. */
export const TERMINALE_PREDEFINITO: TerminaleDto = { carattere: '', dimensione: 13, peso: 'normale', interlinea: 1, spaziatura: 0, cursore: 'blocco', lampeggio: true, tema: 'ailab-scuro', storico: 10000, copiaSelezione: false, grassettoBrillante: true, contrasto: 1 };

/** I caratteri a spaziatura fissa più comuni che risultano installati (confronto delle larghezze col carattere di ripiego). */
export function caratteriInstallati(): string[] {
  const CANDIDATI = ['Cascadia Code', 'Cascadia Mono', 'JetBrains Mono', 'Fira Code', 'Consolas', 'Source Code Pro', 'Hack', 'IBM Plex Mono', 'Iosevka', 'Victor Mono', 'Roboto Mono', 'Ubuntu Mono', 'DejaVu Sans Mono', 'Inconsolata', 'Monaspace Neon', 'Lucida Console', 'Courier New'];
  const c = document.createElement('canvas').getContext('2d');
  if (!c) return [];
  const prova = 'mmmmmmmmmmlli10OWw@';
  const larghezza = (f: string) => { c.font = `32px ${f}`; return c.measureText(prova).width; };
  const basi = ['monospace', 'serif', 'sans-serif'].map((b) => [b, larghezza(b)] as const);
  return CANDIDATI.filter((n) => basi.some(([b, w]) => larghezza(`'${n}', ${b}`) !== w));
}
