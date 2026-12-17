/** Da dove AI Lab sa che un commit è di una sessione. Nessuna stima: senza una di queste fonti il commit resta non attribuito. */
export type OrigineAttribuzione = 'ade' | 'registro';

export interface Attribuzione {
  /** Come l'ha visto la fonte: intero o abbreviato (git commit stampa 7 caratteri). */
  readonly hash: string;
  readonly idSessione: string;
  readonly origine: OrigineAttribuzione;
  readonly quando: string;
}

const HASH = /^[0-9a-f]{7,40}$/;
export const eHash = (h: string) => HASH.test(h);

/** L'attribuzione di un commit (hash intero), se un hash registrato ne è il prefisso. Vince il pannello di AI Lab. */
export function attribuzioneDi(hashIntero: string, attribuzioni: readonly Attribuzione[]): Attribuzione | undefined {
  let trovata: Attribuzione | undefined;
  for (const a of attribuzioni) {
    if (!hashIntero.startsWith(a.hash)) continue;
    if (a.origine === 'ade') return a;
    trovata ??= a;
  }
  return trovata;
}

/**
 * Gli hash dei commit riusciti nell'uscita di un `git commit`: la riga «[ramo abc1234] titolo»
 * (anche «[ramo (root-commit) abc1234]» e rami con «/»).
 */
export function hashDaUscitaCommit(uscita: string): string[] {
  const trovati: string[] = [];
  for (const m of uscita.matchAll(/^\[[^\]\s]+(?: \(root-commit\))? ([0-9a-f]{7,40})\] /gm)) trovati.push(m[1]!);
  return trovati;
}

/** Un comando di shell che contiene un `git commit` (anche dopo && o ;, con opzioni di git prima). */
export function eComandoCommit(comando: string): boolean {
  return /(^|[;&|]\s*|\s)git(\s+-[cC]\s+\S+|\s+--?[a-z-]+(=\S+)?)*\s+commit\b/.test(comando);
}
