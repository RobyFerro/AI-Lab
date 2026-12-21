import { testoCodificato, type TestoCodificato } from '../../Shared/TestoCodificato';

/**
 * Il manifesto di un'estensione: il package.json della sua cartella, nella forma di quelli di VS Code.
 * Dice chi è l'estensione, con quali versioni di AI Lab funziona, quale file eseguire, quando avviarla
 * e quali comandi mette nella palette. AI Lab mostra i comandi senza eseguire il codice dell'estensione.
 */
export interface ComandoContribuito {
  /** L'identificativo, che comincia col nome dell'estensione: «ccswap.cambia». */
  readonly comando: string;
  readonly titolo: string;
  /** Il prefisso nella palette («Ccswap: Cambia account»); vuoto se non c'è. */
  readonly categoria: string;
}

export interface Manifesto {
  /** editore.nome: unico fra le estensioni. */
  readonly id: string;
  readonly nome: string;
  readonly editore: string;
  readonly versione: string;
  readonly nomeVisibile: string;
  readonly descrizione: string;
  /** Il file JavaScript da eseguire, relativo alla cartella dell'estensione. */
  readonly principale: string;
  /** Le versioni di AI Lab con cui funziona (engines.ailab): «^0.4.0», «>=0.4.0» o «0.4.0». */
  readonly motore: string;
  /** Quando avviarla: «onStartupFinished», «*», «onCommand:<comando>». I comandi del manifesto la avviano da soli. */
  readonly attivazione: readonly string[];
  readonly comandi: readonly ComandoContribuito[];
}

export type EsitoManifesto = { readonly ok: true; readonly manifesto: Manifesto } | { readonly ok: false; readonly motivo: TestoCodificato };

const NOME = /^[a-z0-9][a-z0-9-]{0,49}$/;
const VERSIONE = /^(\d+)\.(\d+)\.(\d+)(?:-[0-9A-Za-z.-]+)?$/;
const MOTORE = /^(\^|>=)?(\d+\.\d+\.\d+)$/;
const COMANDO = /^[A-Za-z0-9][\w.-]{0,99}$/;
const MASSIMO_COMANDI = 100;

const testo = (x: unknown): x is string => typeof x === 'string';
/** Il motivo del rifiuto: il testo italiano ha già i valori al posto dei segnaposto, il codice li porta per le traduzioni. */
const no = (codice: string, frase: string, parametri?: Readonly<Record<string, string | number>>): EsitoManifesto =>
  ({ ok: false, motivo: testoCodificato(codice, frase.replace(/{{(\w+)}}/g, (_, k: string) => String(parametri?.[k] ?? '')), parametri) });

/** Il file principale resta dentro la cartella dell'estensione ed è JavaScript. */
function principaleValido(p: string): boolean {
  if (!/\.(c?js)$/i.test(p) || p.length > 200) return false;
  if (/^[\\/]/.test(p) || /^[A-Za-z]:/.test(p)) return false;
  return !p.split(/[\\/]/).some((parte) => parte === '..');
}

/** Legge e controlla il contenuto di package.json. Il primo problema trovato è il motivo del rifiuto. */
export function leggiManifesto(x: unknown): EsitoManifesto {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return no('nonOggetto', 'package.json non contiene un oggetto JSON.');
  const m = x as Record<string, unknown>;
  if (!testo(m['name']) || !NOME.test(m['name'])) return no('nome', 'il campo name deve avere da 1 a 50 caratteri fra lettere minuscole, cifre e trattini.');
  if (!testo(m['publisher']) || !NOME.test(m['publisher'])) return no('editore', 'il campo publisher deve avere da 1 a 50 caratteri fra lettere minuscole, cifre e trattini.');
  if (!testo(m['version']) || !VERSIONE.test(m['version'])) return no('versione', 'il campo version deve essere una versione come 1.0.0.');
  const engines = m['engines'];
  const motore = engines && typeof engines === 'object' ? (engines as Record<string, unknown>)['ailab'] : undefined;
  if (!testo(motore) || !MOTORE.test(motore.trim())) return no('motore', 'il campo engines.ailab deve dire con quali versioni di AI Lab funziona, come ^0.4.0.');
  if (!testo(m['main']) || !principaleValido(m['main'])) return no('principale', 'il campo main deve indicare un file .js dentro la cartella dell’estensione.');
  const nomeVisibile = m['displayName'] === undefined ? m['name'] : m['displayName'];
  if (!testo(nomeVisibile) || nomeVisibile.trim() === '' || nomeVisibile.length > 80) return no('nomeVisibile', 'il campo displayName deve avere da 1 a 80 caratteri.');
  const descrizione = m['description'] ?? '';
  if (!testo(descrizione) || descrizione.length > 300) return no('descrizione', 'il campo description deve essere un testo di al massimo 300 caratteri.');

  const nome = m['name'];
  const attivazione = m['activationEvents'] ?? [];
  if (!Array.isArray(attivazione) || !attivazione.every(testo)) return no('attivazione', 'il campo activationEvents deve essere un elenco di testi.');
  for (const a of attivazione) {
    if (a === '*' || a === 'onStartupFinished') continue;
    if (a.startsWith('onCommand:') && COMANDO.test(a.slice('onCommand:'.length))) continue;
    return no('eventoSconosciuto', 'l’evento di attivazione «{{evento}}» non è fra quelli che AI Lab conosce: *, onStartupFinished, onCommand:<comando>.', { evento: a.slice(0, 80) });
  }

  const contributi = m['contributes'] ?? {};
  if (!contributi || typeof contributi !== 'object' || Array.isArray(contributi)) return no('contributi', 'il campo contributes deve essere un oggetto.');
  const grezzi = (contributi as Record<string, unknown>)['commands'] ?? [];
  if (!Array.isArray(grezzi) || grezzi.length > MASSIMO_COMANDI) return no('comandi', 'contributes.commands deve essere un elenco di al massimo {{massimo}} comandi.', { massimo: MASSIMO_COMANDI });
  const comandi: ComandoContribuito[] = [];
  for (const c of grezzi as unknown[]) {
    const o = c && typeof c === 'object' ? (c as Record<string, unknown>) : {};
    const id = o['command'], titolo = o['title'], categoria = o['category'] ?? '';
    if (!testo(id) || !COMANDO.test(id) || !id.startsWith(`${nome}.`)) return no('comando', 'ogni comando deve avere un identificativo che comincia con «{{prefisso}}», come «{{prefisso}}apri».', { prefisso: `${nome}.` });
    if (!testo(titolo) || titolo.trim() === '' || titolo.length > 80) return no('titoloComando', 'il comando «{{comando}}» deve avere un title da 1 a 80 caratteri.', { comando: id });
    if (!testo(categoria) || categoria.length > 40) return no('categoria', 'la category del comando «{{comando}}» deve avere al massimo 40 caratteri.', { comando: id });
    if (comandi.some((x) => x.comando === id)) return no('comandoDoppio', 'il comando «{{comando}}» compare due volte.', { comando: id });
    comandi.push({ comando: id, titolo: titolo.trim(), categoria: categoria.trim() });
  }

  return {
    ok: true,
    manifesto: {
      id: `${m['publisher']}.${nome}`, nome, editore: m['publisher'], versione: m['version'],
      nomeVisibile: nomeVisibile.trim(), descrizione, principale: m['main'], motore: motore.trim(),
      attivazione, comandi,
    },
  };
}

function parti(v: string): [number, number, number] | undefined {
  const r = VERSIONE.exec(v.trim());
  return r ? [Number(r[1]), Number(r[2]), Number(r[3])] : undefined;
}

function confronta(a: readonly number[], b: readonly number[]): number {
  for (let i = 0; i < 3; i++) if (a[i]! !== b[i]!) return a[i]! - b[i]!;
  return 0;
}

/**
 * Se la versione di AI Lab soddisfa engines.ailab. «^» segue semver: stessa versione maggiore,
 * oppure stessa minore finché la maggiore è 0 (^0.4.0 vale per 0.4.x, non per 0.5.0).
 */
export function compatibile(motore: string, versioneApp: string): boolean {
  const r = MOTORE.exec(motore.trim());
  const app = parti(versioneApp);
  const min = r ? parti(r[2]!) : undefined;
  if (!r || !app || !min) return false;
  if (r[1] === '>=') return confronta(app, min) >= 0;
  if (r[1] === '^') {
    if (confronta(app, min) < 0 || app[0] !== min[0]) return false;
    return min[0] !== 0 || app[1] === min[1];
  }
  return confronta(app, min) === 0;
}

/** Se un evento di attivazione fa partire l'estensione all'avvio, senza aspettare un comando. */
export function partiAllAvvio(m: Manifesto): boolean {
  return m.attivazione.some((a) => a === '*' || a === 'onStartupFinished');
}

/** I comandi che avviano l'estensione: quelli del manifesto e quelli di onCommand. */
export function comandiCheAttivano(m: Manifesto): readonly string[] {
  const da = m.attivazione.filter((a) => a.startsWith('onCommand:')).map((a) => a.slice('onCommand:'.length));
  return [...new Set([...m.comandi.map((c) => c.comando), ...da])];
}
