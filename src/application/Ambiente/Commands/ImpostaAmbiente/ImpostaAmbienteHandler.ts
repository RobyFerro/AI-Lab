import { normalizzaAmbiente } from '../../../../domain/Ambiente/Policies/OpzioniClaude';
import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { ProgettiErrors } from '../../../Progetti/ProgettiErrors';
import { SessioniErrors } from '../../../Sessioni/SessioniErrors';
import { AmbienteErrors } from '../../AmbienteErrors';
import { CHIAVE_AMBIENTE, type AmbienteVista } from '../../LivelloAmbiente';
import { vistaAmbiente } from '../../VistaAmbiente';
import { ImpostaAmbienteCommand } from './ImpostaAmbienteCommand';

export class ImpostaAmbienteHandler implements RequestHandler<ImpostaAmbienteCommand, Result<AmbienteVista>> {
  constructor(private readonly p: Porte) {}

  async handle(c: ImpostaAmbienteCommand): Promise<Result<AmbienteVista>> {
    const e = normalizzaAmbiente(c.valori);
    if (!e.ok) return Result.failure(AmbienteErrors.ValoreNonValido(e.nome, e.motivo));
    const l = c.livello;
    if (l.tipo === 'ailab') {
      this.p.repositoryPreferenze.imposta(CHIAVE_AMBIENTE, Object.keys(e.valori).length ? JSON.stringify(e.valori) : '');
    } else if (l.tipo === 'progetto') {
      const pr = this.p.repositoryProgetti.trova(l.id);
      if (!pr) return Result.failure(ProgettiErrors.ProgettoNonTrovato(l.id));
      this.p.repositoryProgetti.salva(pr.conAmbiente(e.valori));
    } else {
      const s = this.p.repositorySessioni.trova(l.id);
      if (!s) return Result.failure(SessioniErrors.SessioneNonTrovata(l.id));
      s.impostaAmbiente(e.valori);
      this.p.repositorySessioni.salva(s);
    }
    // Solo i nomi: i valori potrebbero contenere dati che non devono finire nel log.
    this.p.log.info('opzioni di Claude impostate', { livello: l.tipo, variabili: Object.keys(e.valori) });
    return vistaAmbiente(this.p, l);
  }
}

export const definizione = definisciHandler(ImpostaAmbienteCommand.tipo, (p) => new ImpostaAmbienteHandler(p));
