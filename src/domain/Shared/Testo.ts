/** Un nome mostrato all'utente: spazi agli estremi tolti, mai vuoto, al massimo 80 caratteri. */
export function normalizzaNome(testo: string): string | undefined {
  const pulito = testo.trim().replace(/\s+/g, ' ');
  if (pulito.length === 0 || pulito.length > 80) return undefined;
  return pulito;
}
