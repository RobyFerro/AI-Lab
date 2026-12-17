import { Result } from '../Common/Results/Result';
import type { Porte } from '../Porte';
import { SessioniErrors } from '../Sessioni/SessioniErrors';
import { risolviCopia } from '../Versioni/BersaglioCopia';
import type { BersaglioCopia } from '../Versioni/BersaglioCopia';

/** Da dove partono i percorsi dei file: la cartella della sessione (o della copia), o la radice Git se dallaRadice. */
export async function cartellaDeiFile(p: Porte, bersaglio: BersaglioCopia, dallaRadice: boolean): Promise<Result<{ cartella: string; radice: string | undefined }>> {
  let base: string, radice: string | undefined;
  if (typeof bersaglio === 'string') {
    const s = p.repositorySessioni.trova(bersaglio);
    if (!s) return Result.failure(SessioniErrors.SessioneNonTrovata(bersaglio));
    base = s.istantanea.cartella; radice = await p.lettoreGit.radice(base);
  } else {
    const copia = await risolviCopia(p, bersaglio);
    if (!copia.ok) return Result.failure(copia.error);
    base = copia.value.cartella; radice = copia.value.radice;
  }
  return Result.success({ cartella: dallaRadice && radice ? radice : base, radice });
}

export const assolutoIn = (cartella: string, percorso: string) => `${cartella}\\${percorso.replace(/\//g, '\\')}`;
