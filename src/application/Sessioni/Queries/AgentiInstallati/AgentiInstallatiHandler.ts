import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import { preferenzeCorrenti, programmaScelto } from '../../../Preferenze/PreferenzeCorrenti';
import type { Porte } from '../../../Porte';
import type { AgentiTrovati } from '../../IRilevatoreAgenti';
import { AgentiInstallatiQuery } from './AgentiInstallatiQuery';

export class AgentiInstallatiHandler implements RequestHandler<AgentiInstallatiQuery, Result<AgentiTrovati>> {
  constructor(private readonly p: Porte) {}

  async handle(): Promise<Result<AgentiTrovati>> {
    const trovati = this.p.rilevatoreAgenti.rileva();
    // Un percorso scelto nelle preferenze vale più del PATH, finché il file esiste.
    const preferenze = preferenzeCorrenti(this.p);
    const scelto = (a: 'claude' | 'codex' | 'shell') => programmaScelto(this.p, preferenze, a) ?? trovati[a];
    return Result.success({ ...trovati, claude: scelto('claude'), codex: scelto('codex'), shell: scelto('shell') });
  }
}

export const definizione = definisciHandler(AgentiInstallatiQuery.tipo, (p) => new AgentiInstallatiHandler(p));
