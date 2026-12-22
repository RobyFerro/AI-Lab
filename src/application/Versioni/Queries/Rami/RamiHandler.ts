import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { risolviCopia } from '../../BersaglioCopia';
import { RamiQuery, type RamiVista } from './RamiQuery';

const norm = (x: string) => x.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();

export class RamiHandler implements RequestHandler<RamiQuery, Result<RamiVista>> {
  constructor(private readonly p: Porte) {}

  async handle(q: RamiQuery): Promise<Result<RamiVista>> {
    const copia = await risolviCopia(this.p, q.bersaglio);
    if (!copia.ok) return Result.failure(copia.error);
    const { radice } = copia.value;
    const [locali, remoti, copie] = await Promise.all([this.p.lettoreGit.rami(radice), this.p.lettoreGit.ramiRemoti(radice), this.p.lettoreGit.copieDiLavoro(radice)]);
    const qui = copie.find((c) => norm(c.percorso) === norm(radice));
    const altrove = new Map(copie.filter((c) => c !== qui).map((c) => [c.ramo, this.p.ispettoreCartelle.nomeCartella(c.percorso)]));
    return Result.success({
      // Con HEAD staccato la copia non porta il nome di un ramo vero.
      corrente: qui && locali.includes(qui.ramo) ? qui.ramo : '',
      locali: locali.map((nome) => ({ nome, occupato: altrove.get(nome) ?? null })),
      soloRemoti: remoti.filter((r) => !locali.includes(r)),
    });
  }
}

export const definizione = definisciHandler(RamiQuery.tipo, (p) => new RamiHandler(p));
