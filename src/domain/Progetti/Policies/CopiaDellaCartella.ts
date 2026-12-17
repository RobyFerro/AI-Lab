/** In quale copia di lavoro sta una cartella: quella col percorso più lungo che la contiene (maiuscole ignorate, come su Windows). */
export function copiaDellaCartella(cartella: string, copie: readonly string[]): string | undefined {
  const norm = (p: string) => p.replace(/[\\/]+$/, '').replace(/\//g, '\\').toLowerCase();
  const c = norm(cartella);
  let migliore: string | undefined;
  for (const copia of copie) {
    const k = norm(copia);
    if ((c === k || c.startsWith(k + '\\')) && (!migliore || k.length > norm(migliore).length)) migliore = copia;
  }
  return migliore;
}
