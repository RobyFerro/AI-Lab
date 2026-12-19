/**
 * Evidenziazione della sintassi per la vista File e le Differenze, solo in lettura.
 * Shiki (le grammatiche di VS Code) si carica alla prima richiesta, e ogni lingua solo quando serve.
 * Motore JavaScript invece del WebAssembly: niente wasm da servire, la CSP resta com'è.
 */
import type { HighlighterCore, ThemedToken } from 'shiki/core';

export interface Pezzo { readonly testo: string; readonly colore?: string; readonly corsivo?: boolean }
export type RigaColorata = readonly Pezzo[];

/** Sopra questi limiti il file resta testo semplice: colorarlo bloccherebbe l'interfaccia. */
export const LIMITE_CARATTERI = 300_000;
export const LIMITE_RIGHE = 8_000;
/**
 * Shiki lascia senza colori il resto di una riga se ci mette più di mezzo secondo. La prima riga di una lingua appena caricata
 * può sforarlo a macchina carica (le sue espressioni si preparano lì), e il risultato monco resterebbe ricordato:
 * ai testi brevi, che non possono bloccare l'interfaccia a lungo, si dà più tempo.
 */
const TESTO_BREVE = 20_000;
const TEMPO_RIGA_BREVE_MS = 4_000;

type Caricatore = () => Promise<unknown>;
const LINGUE: Record<string, { nome: string; carica: Caricatore }> = {};
function lingua(nome: string, carica: Caricatore, ...estensioni: string[]) {
  for (const e of estensioni) LINGUE[e] = { nome, carica };
}
lingua('typescript', () => import('shiki/langs/typescript.mjs'), 'ts', 'mts', 'cts');
lingua('tsx', () => import('shiki/langs/tsx.mjs'), 'tsx');
lingua('javascript', () => import('shiki/langs/javascript.mjs'), 'js', 'mjs', 'cjs');
lingua('jsx', () => import('shiki/langs/jsx.mjs'), 'jsx');
lingua('json', () => import('shiki/langs/json.mjs'), 'json');
lingua('jsonc', () => import('shiki/langs/jsonc.mjs'), 'jsonc');
lingua('svelte', () => import('shiki/langs/svelte.mjs'), 'svelte');
lingua('vue', () => import('shiki/langs/vue.mjs'), 'vue');
lingua('html', () => import('shiki/langs/html.mjs'), 'html', 'htm');
lingua('css', () => import('shiki/langs/css.mjs'), 'css');
lingua('scss', () => import('shiki/langs/scss.mjs'), 'scss');
lingua('markdown', () => import('shiki/langs/markdown.mjs'), 'md', 'markdown');
lingua('python', () => import('shiki/langs/python.mjs'), 'py');
lingua('csharp', () => import('shiki/langs/csharp.mjs'), 'cs');
lingua('java', () => import('shiki/langs/java.mjs'), 'java');
lingua('go', () => import('shiki/langs/go.mjs'), 'go');
lingua('rust', () => import('shiki/langs/rust.mjs'), 'rs');
lingua('yaml', () => import('shiki/langs/yaml.mjs'), 'yml', 'yaml');
lingua('toml', () => import('shiki/langs/toml.mjs'), 'toml');
lingua('xml', () => import('shiki/langs/xml.mjs'), 'xml', 'csproj', 'props', 'targets', 'svg');
lingua('sql', () => import('shiki/langs/sql.mjs'), 'sql');
lingua('shellscript', () => import('shiki/langs/shellscript.mjs'), 'sh', 'bash');
lingua('powershell', () => import('shiki/langs/powershell.mjs'), 'ps1', 'psm1');
lingua('bat', () => import('shiki/langs/bat.mjs'), 'bat', 'cmd');
lingua('ini', () => import('shiki/langs/ini.mjs'), 'ini', 'cfg', 'editorconfig');
lingua('dockerfile', () => import('shiki/langs/docker.mjs'), 'dockerfile');

const TEMA = 'dark-plus';

/** La lingua di un file dal suo nome; undefined se AI Lab non la conosce. */
export function linguaDelFile(percorso: string): string | undefined {
  const nome = percorso.split(/[\\/]/).pop()?.toLowerCase() ?? '';
  if (nome === 'dockerfile') return 'dockerfile';
  const est = nome.includes('.') ? nome.slice(nome.lastIndexOf('.') + 1) : '';
  return LINGUE[est] ? est : undefined;
}

let evidenziatore: Promise<HighlighterCore> | undefined;
const caricate = new Map<string, Promise<void>>();

async function pronto(est: string): Promise<{ h: HighlighterCore; nome: string }> {
  evidenziatore ??= (async () => {
    const [{ createHighlighterCore }, { createJavaScriptRegexEngine }, tema] = await Promise.all([
      import('shiki/core'), import('shiki/engine/javascript'), import('shiki/themes/dark-plus.mjs'),
    ]);
    return createHighlighterCore({ themes: [tema.default], langs: [], engine: createJavaScriptRegexEngine() });
  })();
  const h = await evidenziatore;
  const l = LINGUE[est]!;
  if (!caricate.has(l.nome)) caricate.set(l.nome, l.carica().then((m) => h.loadLanguage((m as { default: never }).default)));
  await caricate.get(l.nome);
  return { h, nome: l.nome };
}

const ricordati = new Map<string, RigaColorata[]>();

/**
 * Le righe colorate di un testo, o undefined se non si colora (lingua sconosciuta, testo troppo grande, errore).
 * Lo stesso testo si colora una volta sola: la vista File lo rilegge ogni pochi secondi.
 */
export async function colora(testo: string, percorso: string): Promise<RigaColorata[] | undefined> {
  const est = linguaDelFile(percorso);
  if (!est || testo.length > LIMITE_CARATTERI) return undefined;
  const righe = testo.split('\n').length;
  if (righe > LIMITE_RIGHE) return undefined;
  const chiave = est + String.fromCharCode(0) + testo;
  const gia = ricordati.get(chiave);
  if (gia) return gia;
  try {
    const { h, nome } = await pronto(est);
    const token: ThemedToken[][] = h.codeToTokensBase(testo, { lang: nome, theme: TEMA, ...(testo.length <= TESTO_BREVE ? { tokenizeTimeLimit: TEMPO_RIGA_BREVE_MS } : {}) });
    const risultato = token.map((riga) => riga.map((t) => ({ testo: t.content, ...(t.color ? { colore: t.color } : {}), ...((t.fontStyle ?? 0) & 1 ? { corsivo: true } : {}) })));
    if (ricordati.size > 20) ricordati.delete(ricordati.keys().next().value!);
    ricordati.set(chiave, risultato);
    return risultato;
  } catch {
    return undefined;
  }
}
