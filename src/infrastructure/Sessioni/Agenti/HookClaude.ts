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

/** Le impostazioni passate con --settings: un hook per evento che chiama lo script di AI Lab. */
/** ambiente: le opzioni di Claude risolte; nel file --settings prevalgono su ~/.claude/settings.json. */
export function impostazioniHook(eseguibileNode: string, script: string, ambiente: Readonly<Record<string, string>> = {}, permessi: readonly string[] = []): string {
  const barre = (p: string) => p.replace(/\\/g, '/');
  const hooks = Object.fromEntries(
    HOOK_ASCOLTATI.map((nome) => [nome, [{ hooks: [{ type: 'command', command: `"${barre(eseguibileNode)}" "${barre(script)}" ${nome}` }] }]]),
  );
  return JSON.stringify({ hooks, ...(Object.keys(ambiente).length ? { env: ambiente } : {}), ...(permessi.length ? { permissions: { allow: [...permessi] } } : {}) });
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
