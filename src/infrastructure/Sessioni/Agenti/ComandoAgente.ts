import type { Sessione } from '../../../domain/Sessioni/Aggregates/Sessione';

export interface ComandoAgente {
  /** Nome del programma; il percorso completo lo risolve il gestore dei terminali. */
  readonly programma: string;
  readonly argomenti: readonly string[];
}

export interface ContestoAvvio {
  readonly riprendi: boolean;
  /** File di impostazioni di AI Lab per Claude Code (gli hook): sta fuori dal repository. */
  readonly fileImpostazioniClaude: string;
  /** File --mcp-config col server del browser di AI Lab (Claude Code). */
  readonly fileMcpClaude?: string;
  /** Valore di --agents per Claude Code (il sottoagente pilota del browser); assente se la versione non lo accetta. */
  readonly agentiClaude?: string;
  /** Override -c di Codex per lo stesso server. */
  readonly argomentiCodex?: readonly string[];
}

/** Divide gli argomenti scritti dall'utente come farebbe una shell semplice: spazi come separatori, virgolette doppie per tenerli insieme. */
export function dividiArgomenti(testo: string): string[] {
  const out: string[] = [];
  let corrente = '';
  let tra = false;
  let iniziato = false;
  for (const ch of testo) {
    if (ch === '"') { tra = !tra; iniziato = true; continue; }
    if (!tra && (ch === ' ' || ch === '\t')) { if (iniziato) { out.push(corrente); corrente = ''; iniziato = false; } continue; }
    corrente += ch; iniziato = true;
  }
  if (iniziato) out.push(corrente);
  return out;
}

/** Traduce una sessione nella riga di comando del suo agente. Un agente nuovo = un caso nuovo qui. */
export function comandoAgente(s: Sessione, c: ContestoAvvio): ComandoAgente {
  const d = s.istantanea;
  const extra = dividiArgomenti(d.argomenti);
  switch (d.agente) {
    case 'claude':
      return {
        programma: 'claude',
        argomenti: [
          ...(c.riprendi ? ['--resume', d.idConversazione] : ['--session-id', d.idConversazione]),
          // --mcp-config accetta più valori: va prima di un'altra opzione, che chiude l'elenco.
          ...(c.fileMcpClaude ? ['--mcp-config', c.fileMcpClaude] : []),
          ...(c.agentiClaude ? ['--agents', c.agentiClaude] : []),
          '--settings', c.fileImpostazioniClaude,
          ...(d.modello ? ['--model', d.modello] : []),
          ...extra,
        ],
      };
    case 'codex':
      // codex è installato come script .cmd: ConPTY non lo avvia direttamente.
      return { programma: 'cmd.exe', argomenti: ['/d', '/c', 'codex', ...(c.argomentiCodex ?? []), ...(d.modello ? ['-m', d.modello] : []), ...extra] };
    case 'shell':
      return { programma: 'powershell.exe', argomenti: ['-NoLogo', ...extra] };
  }
}
