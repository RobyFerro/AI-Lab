import { copiaDellaCartella } from '../../../../domain/Progetti/Policies/CopiaDellaCartella';
import { Sessione } from '../../../../domain/Sessioni/Aggregates/Sessione';
import { eAgente } from '../../../../domain/Shared/Agente';
import { normalizzaNome } from '../../../../domain/Shared/Testo';
import { normalizzaArgomenti, normalizzaModello } from '../../../../domain/Progetti/Policies/Impostazioni';
import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import type { Porte } from '../../../Porte';
import { ProgettiErrors } from '../../../Progetti/ProgettiErrors';
import { SessioniErrors } from '../../SessioniErrors';
import { vistaSessione, type SessioneVista } from '../../SessioneVista';
import { CreaSessioneCommand } from './CreaSessioneCommand';

export class CreaSessioneHandler implements RequestHandler<CreaSessioneCommand, Result<SessioneVista>> {
  constructor(private readonly p: Porte) {}

  async handle(c: CreaSessioneCommand): Promise<Result<SessioneVista>> {
    const progetto = this.p.repositoryProgetti.trova(c.idProgetto);
    if (!progetto) return Result.failure(ProgettiErrors.ProgettoNonTrovato(c.idProgetto));
    const nome = normalizzaNome(c.nome);
    if (!nome) return Result.failure(SessioniErrors.NomeNonValido());
    if (!eAgente(c.agente)) return Result.failure(SessioniErrors.AgenteSconosciuto(c.agente));
    const modello = normalizzaModello(c.modello ?? progetto.dati.modello);
    if (modello === undefined) return Result.failure(ProgettiErrors.ModelloNonValido(c.modello ?? ''));
    const argomenti = normalizzaArgomenti(c.argomenti);
    if (argomenti === undefined) return Result.failure(SessioniErrors.ArgomentiNonValidi());
    let cartella = progetto.cartella;
    if (c.cartella.trim()) {
      const esistente = this.p.ispettoreCartelle.cartellaEsistente(c.cartella.trim());
      const copie = (await this.p.lettoreGit.copieDiLavoro(progetto.cartella)).map((x) => x.percorso);
      if (!esistente || !copiaDellaCartella(esistente, [progetto.cartella, ...copie])) return Result.failure(SessioniErrors.CartellaFuoriProgetto(c.cartella.trim(), progetto.nome));
      cartella = esistente;
    }

    const sessione = Sessione.nuova({
      id: this.p.generatoreId.nuovo(),
      idProgetto: progetto.id,
      nome,
      agente: c.agente,
      cartella,
      idConversazione: this.p.generatoreId.nuovo(),
      modello: c.agente === 'shell' ? '' : modello,
      argomenti,
      creataIl: this.p.orologio.adesso(),
      ...(c.nomeAutomatico ? { nomeAutomatico: true } : {}),
    });
    this.p.repositorySessioni.salva(sessione);
    this.p.log.info('sessione creata', { id: sessione.id, progetto: progetto.id, agente: c.agente });
    return Result.success(vistaSessione(sessione));
  }
}

export const definizione = definisciHandler(CreaSessioneCommand.tipo, (p) => new CreaSessioneHandler(p));
