import type { EventoAgente } from '../../../domain/Sessioni/Policies/CicloStato';

/** Gli hook di Claude Code che AI Lab ascolta. Provati il 2026-12-15 con Claude Code 2.1.347: SessionStart, UserPromptSubmit, Stop. */
export const HOOK_ASCOLTATI = ['SessionStart', 'UserPromptSubmit', 'PreToolUse', 'PostToolUse', 'Notification', 'Stop'] as const;

/** Traduzione dal nome dell'hook all'evento del dominio. Ciò che non conosciamo viene ignorato. */
export function eventoDaHook(nomeHook: string, messaggio?: string): EventoAgente | undefined {
  switch (nomeHook) {
    case 'SessionStart': return { tipo: 'pronta' };
    case 'UserPromptSubmit': return { tipo: 'prompt' };
    case 'PreToolUse':
    case 'PostToolUse': return { tipo: 'strumento' };
    case 'Notification': return messaggio ? { tipo: 'attesa', motivo: messaggio } : { tipo: 'attesa' };
    case 'Stop': return { tipo: 'fine-turno' };
    default: return undefined;
  }
}

/** Gli hook che Claude Code sa consegnare con una chiamata HTTP; SessionStart accetta solo comandi (provato con la 2.1.352). */
const HOOK_HTTP: ReadonlySet<string> = new Set(['UserPromptSubmit', 'PreToolUse', 'PostToolUse', 'Notification', 'Stop']);

/**
 * Le impostazioni passate con --settings: un hook per evento.
 * Con urlHttp gli eventi arrivano ad AI Lab con una chiamata locale (pochi millisecondi, e Claude Code li manda in ordine);
 * senza, ogni evento avvia lo script con node, e Claude Code lo aspetta: su Windows è circa un secondo per strumento e per prompt.
 * ambiente: le opzioni di Claude risolte; nel file --settings prevalgono su ~/.claude/settings.json.
 */
export function impostazioniHook(eseguibileNode: string, script: string, ambiente: Readonly<Record<string, string>> = {}, permessi: readonly string[] = [], urlHttp?: string): string {
  const barre = (p: string) => p.replace(/\\/g, '/');
  const hooks = Object.fromEntries(
    HOOK_ASCOLTATI.map((nome) => [nome, [{ hooks: [urlHttp && HOOK_HTTP.has(nome)
      ? { type: 'http', url: `${urlHttp}/${nome}`, timeout: 5 }
      : { type: 'command', command: `"${barre(eseguibileNode)}" "${barre(script)}" ${nome}` }] }]]),
  );
  return JSON.stringify({ hooks, ...(Object.keys(ambiente).length ? { env: ambiente } : {}), ...(permessi.length ? { permissions: { allow: [...permessi] } } : {}) });
}

/**
 * Gli hook HTTP vanno a 127.0.0.1: se l'ambiente ha un proxy, l'indirizzo locale deve restarne fuori, o gli eventi si perdono.
 * Tocca NO_PROXY solo quando un proxy c'è e il locale non è già escluso.
 */
export function fuoriDalProxy(env: Readonly<Record<string, string | undefined>>): Record<string, string | undefined> {
  const chiavi = Object.keys(env);
  if (!chiavi.some((k) => /^(https?|all)_proxy$/i.test(k) && env[k])) return { ...env };
  const chiave = chiavi.find((k) => /^no_proxy$/i.test(k)) ?? 'NO_PROXY';
  const attuale = env[chiave] ?? '';
  if (/(^|,)\s*(127\.0\.0\.1|\*)\s*(,|$)/.test(attuale)) return { ...env };
  return { ...env, [chiave]: attuale ? attuale + ',127.0.0.1,localhost' : '127.0.0.1,localhost' };
}

/** Lo script che gli hook eseguono: legge l'evento da stdin e lo passa ad AI Lab sulla named pipe. */
export const SCRIPT_HOOK = `const net = require('net');
const nome = process.argv[2];
const tubo = process.env.ADE_PIPE;
if (!tubo) process.exit(0);
setTimeout(() => process.exit(0), 3000);
let dati = '';
process.stdin.on('data', (c) => (dati += c));
process.stdin.on('end', () => {
  const s = net.connect(tubo, () => {
    let messaggio;
    try { const j = JSON.parse(dati); if (typeof j.message === 'string') messaggio = j.message.slice(0, 300); } catch {}
    s.end(JSON.stringify({ token: process.env.ADE_TOKEN, sessione: process.env.ADE_SESSIONE, hook: nome, messaggio }) + '\\n');
  });
  s.on('error', () => process.exit(0));
  s.on('close', () => process.exit(0));
});
`;
