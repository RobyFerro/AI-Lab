const BOM = String.fromCharCode(0xfeff);

/**
 * Il testo da scrivere con le abitudini del file che sostituisce: stesso a capo (CRLF o LF, quello prevalente)
 * e stesso BOM iniziale. L'editor lavora sempre con LF e senza BOM: senza questo, salvare una riga
 * riscriverebbe tutto il file agli occhi di Git.
 */
export function adattaAlFile(nuovo: string, originale: string): string {
  const crlf = (originale.match(/\r\n/g) ?? []).length;
  const lf = (originale.match(/\n/g) ?? []).length - crlf;
  const aCapo = crlf > lf ? '\r\n' : '\n';
  const conBom = originale.startsWith(BOM);
  const pulito = (nuovo.startsWith(BOM) ? nuovo.slice(1) : nuovo).replace(/\r\n/g, '\n');
  return (conBom ? BOM : '') + (aCapo === '\n' ? pulito : pulito.replace(/\n/g, '\r\n'));
}
