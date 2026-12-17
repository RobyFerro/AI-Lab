/** Le regole delle impostazioni di un progetto e degli avvii di sessione: valgono anche senza computer. */

/** Il nome di un modello come lo accettano gli agenti (opus, sonnet, gpt-5, claude-opus-5-5[1m]); vuoto = il predefinito dell'agente. */
export function normalizzaModello(modello: string): string | undefined {
  const m = modello.trim();
  if (m === '') return '';
  return /^[A-Za-z0-9._:\-[\]]{1,80}$/.test(m) ? m : undefined;
}

/** Il comando di preparazione di un worktree: una riga sola, al massimo 500 caratteri; vuoto = nessuno. */
export function normalizzaComando(comando: string): string | undefined {
  const c = comando.trim();
  if (c.includes('\n') || c.includes('\r') || c.length > 500) return undefined;
  return c;
}

/** Gli argomenti di avvio aggiunti dall'utente: una riga, al massimo 300 caratteri. */
export function normalizzaArgomenti(argomenti: string): string | undefined {
  const a = argomenti.trim();
  if (a.includes('\n') || a.includes('\r') || a.length > 300) return undefined;
  return a;
}

/** Le note del progetto: restano in AI Lab, al massimo 4000 caratteri. */
export function normalizzaNote(note: string): string | undefined {
  const n = note.replace(/\r\n/g, '\n').trimEnd();
  return n.length <= 4000 ? n : undefined;
}
