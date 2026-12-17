import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { ProgettiErrors } from '../../ProgettiErrors';
import { EsaminaCartellaQuery, type EsameCartella } from './EsaminaCartellaQuery';

/** Legge la cartella senza toccarla: Git e ciò che gli agenti vi troverebbero (solo le voci del progetto). */
export class EsaminaCartellaHandler implements RequestHandler<EsaminaCartellaQuery, Result<EsameCartella>> {
  constructor(private readonly p: Porte) {}

  async handle(q: EsaminaCartellaQuery): Promise<Result<EsameCartella>> {
    const cartella = this.p.ispettoreCartelle.cartellaEsistente(q.cartella);
    if (!cartella) return Result.failure(ProgettiErrors.CartellaInesistente(q.cartella));
    const esistente = this.p.repositoryProgetti.trovaPerCartella(cartella);
    if (esistente) return Result.failure(ProgettiErrors.CartellaGiaAggiunta(esistente.nome));
    const haGit = this.p.ispettoreCartelle.eRepositoryGit(cartella);
    const [ramoBase, copie, claude, codex] = await Promise.all([
      haGit ? this.p.lettoreGit.ramoBase(cartella) : Promise.resolve(undefined),
      haGit ? this.p.lettoreGit.copieDiLavoro(cartella) : Promise.resolve([]),
      this.p.lettoreHarness.leggi('claude', cartella),
      this.p.lettoreHarness.leggi('codex', cartella),
    ]);
    const delProgetto = (l: typeof claude) => l.voci.filter((v) => v.ambito === 'progetto' || v.ambito === 'locale');
    const vc = delProgetto(claude);
    return Result.success({
      cartella,
      nomeSuggerito: this.p.ispettoreCartelle.nomeCartella(cartella),
      git: haGit ? { ramoBase: ramoBase ?? null, worktree: copie.filter((c) => !c.principale).length } : null,
      claude: { istruzioni: vc.some((v) => v.categoria === 'istruzioni'), skill: vc.filter((v) => v.categoria === 'skill').length, agenti: vc.filter((v) => v.categoria === 'agenti').length },
      codex: { istruzioni: delProgetto(codex).some((v) => v.categoria === 'istruzioni') },
    });
  }
}

export const definizione = definisciHandler(EsaminaCartellaQuery.tipo, (p) => new EsaminaCartellaHandler(p));
