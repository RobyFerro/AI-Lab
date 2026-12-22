import { testoCodificato, type TestoCodificato } from '../../Shared/TestoCodificato';
import { eSceltaLingua, type SceltaLingua } from './Lingua';
import { INTERFACCE_CLAUDE, type InterfacciaClaude } from '../../Shared/Agente';

/** Le preferenze di AI Lab (valgono per tutta l'app, non per un progetto). Salvate come testo per chiave. */
export type AgenteConPercorso = 'claude' | 'codex' | 'shell';

/** I temi colore del terminale. I colori stanno nell'interfaccia (temiTerminale.ts): qui solo i nomi ammessi. */
export const TEMI_TERMINALE = ['ailab-scuro', 'ailab-chiaro', 'dracula', 'one-dark', 'tokyo-night', 'nord', 'gruvbox-scuro', 'monokai', 'solarized-scuro', 'solarized-chiaro'] as const;
export type TemaTerminale = (typeof TEMI_TERMINALE)[number];
export const CURSORI = ['blocco', 'barra', 'sottolineato'] as const;
export type Cursore = (typeof CURSORI)[number];
export const PESI = ['leggero', 'normale', 'medio'] as const;
export type Peso = (typeof PESI)[number];

/** Le impostazioni del terminale, come un profilo di iTerm2. */
export interface Terminale {
  /** Vuoto: il carattere di AI Lab (JetBrains Mono, poi Consolas). */
  readonly carattere: string;
  readonly dimensione: number;
  readonly peso: Peso;
  /** Altezza della riga, in multipli della dimensione del carattere. */
  readonly interlinea: number;
  /** Spazio in più fra le lettere, in pixel. */
  readonly spaziatura: number;
  readonly cursore: Cursore;
  readonly lampeggio: boolean;
  readonly tema: TemaTerminale;
  /** Righe che restano scorrendo indietro. */
  readonly storico: number;
  /** Il testo selezionato va negli appunti senza Ctrl+C. */
  readonly copiaSelezione: boolean;
  /** Il testo in grassetto usa i colori brillanti del tema. */
  readonly grassettoBrillante: boolean;
  /** Contrasto minimo fra testo e sfondo (1 = colori del tema così come sono). */
  readonly contrasto: number;
}

type Numerica = { readonly tipo: 'numero'; readonly min: number; readonly max: number; readonly passo: number; readonly predefinito: number; readonly unita: string };
type Scelta = { readonly tipo: 'scelta'; readonly valori: readonly string[]; readonly predefinito: string };
type SiNo = { readonly tipo: 'sino'; readonly predefinito: boolean };

/** Una regola per ogni impostazione del terminale: chi la valida e chi la mostra leggono da qui. */
export const REGOLE_TERMINALE = {
  dimensione: { tipo: 'numero', min: 9, max: 24, passo: 1, predefinito: 13, unita: 'pt' },
  peso: { tipo: 'scelta', valori: PESI, predefinito: 'normale' },
  interlinea: { tipo: 'numero', min: 1, max: 2, passo: 0.05, predefinito: 1, unita: '×' },
  spaziatura: { tipo: 'numero', min: 0, max: 5, passo: 1, predefinito: 0, unita: 'px' },
  cursore: { tipo: 'scelta', valori: CURSORI, predefinito: 'blocco' },
  lampeggio: { tipo: 'sino', predefinito: true },
  tema: { tipo: 'scelta', valori: TEMI_TERMINALE, predefinito: 'ailab-scuro' },
  storico: { tipo: 'numero', min: 1000, max: 100000, passo: 1000, predefinito: 10000, unita: 'righe' },
  copiaSelezione: { tipo: 'sino', predefinito: false },
  grassettoBrillante: { tipo: 'sino', predefinito: true },
  contrasto: { tipo: 'numero', min: 1, max: 7, passo: 0.5, predefinito: 1, unita: ':1' },
} as const satisfies Record<Exclude<keyof Terminale, 'carattere'>, Numerica | Scelta | SiNo>;
type ChiaveRegola = keyof typeof REGOLE_TERMINALE;

/** Come si legge la chat delle sessioni Claude Code: caratteri (vuoto: quelli di AI Lab), grandezza di tutto ciò che sta nella chat, larghezza della colonna. */
export interface AspettoChat {
  readonly carattere: string;
  readonly carattereCodice: string;
  /** In percentuale della grandezza normale. */
  readonly dimensione: number;
  /** La larghezza massima della colonna della conversazione, in pixel. */
  readonly larghezza: number;
  /** essenziale: i passaggi di Claude raccolti in una riga; dettagliata: uno per uno, con comandi e modifiche in chiaro. */
  readonly vista: VistaChat;
}
export const VISTE_CHAT = ['essenziale', 'dettagliata'] as const;
export type VistaChat = (typeof VISTE_CHAT)[number];
export const REGOLE_CHAT = {
  dimensione: { tipo: 'numero', min: 80, max: 150, passo: 5, predefinito: 100, unita: '%' },
  larghezza: { tipo: 'numero', min: 600, max: 1600, passo: 20, predefinito: 780, unita: 'px' },
} as const satisfies Record<'dimensione' | 'larghezza', Numerica>;
type ChiaveRegolaChat = keyof typeof REGOLE_CHAT;
const CHIAVI_CHAT = ['carattere', 'carattereCodice', 'dimensione', 'larghezza', 'vista'] as const satisfies readonly (keyof AspettoChat)[];
const CHIAVI_TERMINALE = ['carattere', ...(Object.keys(REGOLE_TERMINALE) as ChiaveRegola[])] as const;

export type ChiavePreferenza = `percorso.${AgenteConPercorso}` | 'notifiche' | 'lingua' | 'claude.interfaccia' | `terminale.${keyof Terminale}` | `chat.${keyof AspettoChat}`;

export const CHIAVI: readonly ChiavePreferenza[] = ['percorso.claude', 'percorso.codex', 'percorso.shell', 'notifiche', 'lingua', 'claude.interfaccia', ...CHIAVI_TERMINALE.map((k) => `terminale.${k}` as const), ...CHIAVI_CHAT.map((k) => `chat.${k}` as const)];
export const DIMENSIONE_MINIMA = REGOLE_TERMINALE.dimensione.min;
export const DIMENSIONE_MASSIMA = REGOLE_TERMINALE.dimensione.max;
export const DIMENSIONE_PREDEFINITA = REGOLE_TERMINALE.dimensione.predefinito;

export interface Preferenze {
  /** Vuoto: il programma si cerca nel PATH. */
  readonly percorsi: Readonly<Record<AgenteConPercorso, string>>;
  /** Notifiche di Windows quando una sessione ti aspetta e AI Lab non è in primo piano. */
  readonly notifiche: boolean;
  /** La lingua dell'interfaccia; «sistema» segue quella di Windows. */
  readonly lingua: SceltaLingua;
  /** Come si aprono le sessioni Claude Code da ora in poi: in chat, o nel terminale (la CLI) se lo si sceglie. */
  readonly interfacciaClaude: InterfacciaClaude;
  readonly terminale: Terminale;
  readonly chat: AspettoChat;
}

export function eChiave(k: string): k is ChiavePreferenza {
  return (CHIAVI as readonly string[]).includes(k);
}

export type Validazione = { readonly ok: true; readonly valore: string } | { readonly ok: false; readonly motivo: TestoCodificato };

const PROGRAMMA = /\.(exe|cmd|bat|com)$/i;
const ASSOLUTO = /^([a-zA-Z]:[\\/]|\\\\)/;
// Nomi di carattere separati da virgole: niente virgolette né simboli che entrerebbero nel CSS.
const CARATTERE = /^[\p{L}\p{N} ._-]{1,60}(,[\p{L}\p{N} ._-]{1,60}){0,3}$/u;
const SI_NO: Validazione = { ok: false, motivo: testoCodificato('sino', 'vale «si» o «no».') };

function validaRegola(r: Numerica | Scelta | SiNo, valore: string): Validazione {
  if (r.tipo === 'sino') return valore === 'si' || valore === 'no' ? { ok: true, valore } : SI_NO;
  if (r.tipo === 'scelta') return r.valori.includes(valore) ? { ok: true, valore } : { ok: false, motivo: testoCodificato('scelta', `uno fra: ${r.valori.join(', ')}.`, { valori: r.valori.join(', ') }) };
  const n = Number(valore.replace(',', '.'));
  // Il passo si rispetta arrotondando (0,05 di interlinea), non rifiutando.
  const arrotondato = Math.round(n / r.passo) * r.passo;
  const pulito = Number(arrotondato.toFixed(2));
  // I limiti valgono sul numero scritto: arrotondando, 500 righe di storico diventerebbero 1000.
  return Number.isFinite(n) && n >= r.min && n <= r.max && pulito >= r.min && pulito <= r.max ? { ok: true, valore: String(pulito) } : { ok: false, motivo: testoCodificato('numero', `un numero da ${r.min} a ${r.max}.`, { min: r.min, max: r.max }) };
}

/** Controlla e normalizza il valore di una preferenza. Il valore vuoto riporta al predefinito. */
export function validaPreferenza(chiave: ChiavePreferenza, grezzo: string): Validazione {
  const valore = grezzo.trim();
  if (chiave.startsWith('percorso.')) {
    if (valore === '') return { ok: true, valore };
    if (valore.length > 400 || !ASSOLUTO.test(valore)) return { ok: false, motivo: testoCodificato('percorso', 'serve il percorso completo del programma, per esempio C:\\Programmi\\agente\\agente.exe.') };
    if (!PROGRAMMA.test(valore)) return { ok: false, motivo: testoCodificato('programma', 'il file deve essere un programma (.exe, .cmd, .bat o .com).') };
    return { ok: true, valore };
  }
  if (chiave === 'notifiche') return valore === 'si' || valore === 'no' ? { ok: true, valore } : SI_NO;
  if (chiave === 'lingua') return valore === '' || eSceltaLingua(valore) ? { ok: true, valore } : { ok: false, motivo: testoCodificato('lingua', '«sistema» o il codice di una lingua, per esempio «en».') };
  if (chiave === 'claude.interfaccia') return valore === '' || (INTERFACCE_CLAUDE as readonly string[]).includes(valore) ? { ok: true, valore } : { ok: false, motivo: testoCodificato('scelta', `uno fra: ${INTERFACCE_CLAUDE.join(', ')}.`, { valori: INTERFACCE_CLAUDE.join(', ') }) };
  if (valore === '') return { ok: true, valore };
  if (chiave === 'chat.carattere' || chiave === 'chat.carattereCodice') return CARATTERE.test(valore) ? { ok: true, valore } : { ok: false, motivo: testoCodificato('carattere', 'nomi di carattere separati da virgole, senza virgolette.') };
  if (chiave === 'chat.vista') return validaRegola({ tipo: 'scelta', valori: VISTE_CHAT, predefinito: 'essenziale' }, valore);
  if (chiave === 'chat.dimensione' || chiave === 'chat.larghezza') return validaRegola(REGOLE_CHAT[chiave.slice('chat.'.length) as ChiaveRegolaChat], valore);
  if (chiave === 'terminale.carattere') return CARATTERE.test(valore) ? { ok: true, valore } : { ok: false, motivo: testoCodificato('carattere', 'nomi di carattere separati da virgole, senza virgolette.') };
  const r = REGOLE_TERMINALE[chiave.slice('terminale.'.length) as ChiaveRegola];
  return validaRegola(r, valore);
}

function leggi<K extends ChiaveRegola>(salvate: Readonly<Record<string, string>>, k: K): Terminale[K] {
  const r: Numerica | Scelta | SiNo = REGOLE_TERMINALE[k];
  const grezzo = salvate[`terminale.${k}`];
  const v = grezzo === undefined || grezzo === '' ? undefined : validaRegola(r, grezzo);
  if (!v || !v.ok) return r.predefinito as Terminale[K];
  return (r.tipo === 'numero' ? Number(v.valore) : r.tipo === 'sino' ? v.valore === 'si' : v.valore) as Terminale[K];
}

function numeroChat(salvate: Readonly<Record<string, string>>, k: ChiaveRegolaChat): number {
  const grezzo = salvate[`chat.${k}`];
  const v = grezzo ? validaRegola(REGOLE_CHAT[k], grezzo) : undefined;
  return v?.ok ? Number(v.valore) : REGOLE_CHAT[k].predefinito;
}

/** Le preferenze effettive: quelle salvate, e per le altre il predefinito. */
export function preferenzeDa(salvate: Readonly<Record<string, string>>): Preferenze {
  const t = Object.fromEntries((Object.keys(REGOLE_TERMINALE) as ChiaveRegola[]).map((k) => [k, leggi(salvate, k)])) as Omit<Terminale, 'carattere'>;
  return {
    percorsi: { claude: salvate['percorso.claude'] ?? '', codex: salvate['percorso.codex'] ?? '', shell: salvate['percorso.shell'] ?? '' },
    notifiche: salvate['notifiche'] !== 'no',
    lingua: eSceltaLingua(salvate['lingua'] ?? '') ? (salvate['lingua'] as SceltaLingua) : 'sistema',
    interfacciaClaude: salvate['claude.interfaccia'] === 'terminale' ? 'terminale' : 'chat',
    terminale: { carattere: salvate['terminale.carattere'] ?? '', ...t },
    chat: { carattere: salvate['chat.carattere'] ?? '', carattereCodice: salvate['chat.carattereCodice'] ?? '', dimensione: numeroChat(salvate, 'dimensione'), larghezza: numeroChat(salvate, 'larghezza'), vista: salvate['chat.vista'] === 'dettagliata' ? 'dettagliata' : 'essenziale' },
  };
}

/** Il percorso scelto per l'agente di una sessione, se c'è. */
export function percorsoScelto(p: Preferenze, agente: string): string | undefined {
  return agente === 'claude' || agente === 'codex' || agente === 'shell' ? p.percorsi[agente] || undefined : undefined;
}
