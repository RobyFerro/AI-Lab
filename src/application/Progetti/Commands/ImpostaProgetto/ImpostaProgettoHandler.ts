import { normalizzaComando, normalizzaModello, normalizzaNote } from '../../../../domain/Progetti/Policies/Impostazioni';
import { eAgente } from '../../../../domain/Shared/Agente';
import { normalizzaNome } from '../../../../domain/Shared/Testo';
import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { ProgettiErrors } from '../../ProgettiErrors';
import { vistaProgetto, type ProgettoVista } from '../../ProgettoVista';
import { ImpostaProgettoCommand } from './ImpostaProgettoCommand';

export class ImpostaProgettoHandler implements RequestHandler<ImpostaProgettoCommand, Result<ProgettoVista>> {
  constructor(private readonly p: Porte) {}

  async handle(c: ImpostaProgettoCommand): Promise<Result<ProgettoVista>> {
    const progetto = this.p.repositoryProgetti.trova(c.idProgetto);
    if (!progetto) return Result.failure(ProgettiErrors.ProgettoNonTrovato(c.idProgetto));
    const d = c.dati;
    const nome = normalizzaNome(d.nome);
    if (!nome) return Result.failure(ProgettiErrors.NomeNonValido());
    if (!eAgente(d.agentePredefinito)) return Result.failure(ProgettiErrors.AgenteNonValido(d.agentePredefinito));
    const modello = normalizzaModello(d.modello);
    if (modello === undefined) return Result.failure(ProgettiErrors.ModelloNonValido(d.modello));
    const comando = normalizzaComando(d.comandoPreparazione);
    if (comando === undefined) return Result.failure(ProgettiErrors.ComandoNonValido());
    const note = normalizzaNote(d.note);
    if (note === undefined) return Result.failure(ProgettiErrors.NoteTroppoLunghe());
    const aggiornato = progetto.conImpostazioni({
      nome, agentePredefinito: d.agentePredefinito, modello, comandoPreparazione: comando, note,
      doveLavorano: d.doveLavorano === 'worktree' ? 'worktree' : 'principale',
    });
    this.p.repositoryProgetti.salva(aggiornato);
    this.p.log.info('impostazioni del progetto salvate', { id: progetto.id });
    return Result.success(vistaProgetto(aggiornato));
  }
}

export const definizione = definisciHandler(ImpostaProgettoCommand.tipo, (p) => new ImpostaProgettoHandler(p));
