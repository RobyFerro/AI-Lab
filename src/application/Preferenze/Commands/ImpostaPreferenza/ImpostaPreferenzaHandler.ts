import { eChiave, validaPreferenza, type Preferenze } from '../../../../domain/Preferenze/Policies/Preferenze';
import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { PreferenzeErrors } from '../../PreferenzeErrors';
import { preferenzeCorrenti } from '../../PreferenzeCorrenti';
import { ImpostaPreferenzaCommand } from './ImpostaPreferenzaCommand';

export class ImpostaPreferenzaHandler implements RequestHandler<ImpostaPreferenzaCommand, Result<Preferenze>> {
  constructor(private readonly p: Porte) {}

  async handle(c: ImpostaPreferenzaCommand): Promise<Result<Preferenze>> {
    if (!eChiave(c.chiave)) return Result.failure(PreferenzeErrors.ChiaveSconosciuta(c.chiave));
    const v = validaPreferenza(c.chiave, c.valore);
    if (!v.ok) return Result.failure(PreferenzeErrors.ValoreNonValido(v.motivo));
    // Un percorso che non porta a un file oggi non funzionerebbe all'avvio: si rifiuta subito.
    if (c.chiave.startsWith('percorso.') && v.valore && !this.p.ispettoreCartelle.fileEsistente(v.valore)) return Result.failure(PreferenzeErrors.ProgrammaNonTrovato(v.valore));
    this.p.repositoryPreferenze.imposta(c.chiave, v.valore);
    this.p.log.info('preferenza impostata', { chiave: c.chiave, vuota: v.valore === '' });
    return Result.success(preferenzeCorrenti(this.p));
  }
}

export const definizione = definisciHandler(ImpostaPreferenzaCommand.tipo, (p) => new ImpostaPreferenzaHandler(p));
