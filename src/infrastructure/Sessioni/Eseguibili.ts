import { existsSync } from 'node:fs';
import { delimiter, extname, isAbsolute, join } from 'node:path';

/** Trova un programma nel PATH come farebbe il prompt dei comandi (con le estensioni di PATHEXT). */
export function trovaEseguibile(nome: string, ambiente: NodeJS.ProcessEnv = process.env): string | undefined {
  if (isAbsolute(nome)) return existsSync(nome) ? nome : undefined;
  const estensioni = extname(nome) ? [''] : (ambiente.PATHEXT ?? '.EXE;.CMD;.BAT;.COM').split(';').map((e) => e.toLowerCase());
  for (const cartella of (ambiente.PATH ?? ambiente.Path ?? '').split(delimiter)) {
    if (!cartella) continue;
    for (const est of estensioni) {
      const candidato = join(cartella, nome + est);
      if (existsSync(candidato)) return candidato;
    }
  }
  return undefined;
}
