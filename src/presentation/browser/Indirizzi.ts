/** Il browser di AI Lab apre solo pagine web: http e https. */
export const httpOk = (u: string): boolean => /^https?:\/\//i.test(u);

/** Da quello che si scrive nella barra (o che passa l'agente) a un indirizzo http(s); null se è un altro schema. */
export function normalizzaIndirizzo(testo: string): string | null {
  const t = testo.trim();
  if (!t || /\s/.test(t)) return null;
  if (httpOk(t)) return t;
  if (/^[a-z][a-z0-9+.-]*:/i.test(t) && !/^(localhost|[\w.-]+):\d+/i.test(t)) return null;
  return (/^(localhost|127\.|\[::1\])/i.test(t) ? 'http://' : 'https://') + t;
}
