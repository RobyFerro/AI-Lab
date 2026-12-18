import { ipcMain } from 'electron';
import type { Mediator } from '../../application/Common/Cqrs/Mediator';
import { ImpostaAmbienteCommand } from '../../application/Ambiente/Commands/ImpostaAmbiente/ImpostaAmbienteCommand';
import type { LivelloAmbiente } from '../../application/Ambiente/LivelloAmbiente';
import { AmbienteLivelloQuery } from '../../application/Ambiente/Queries/AmbienteLivello/AmbienteLivelloQuery';
import { Canali } from '../contracts/api';
import { ambienteDto } from '../risposte/Dto';
import { aRispostaIpc } from '../risposte/RispostaIpc';

/** Dal renderer arriva qualunque cosa: si tiene solo una forma di livello riconosciuta. */
function aLivello(x: unknown): LivelloAmbiente {
  const o = (x ?? {}) as { tipo?: unknown; id?: unknown };
  if ((o.tipo === 'progetto' || o.tipo === 'sessione') && typeof o.id === 'string') return { tipo: o.tipo, id: o.id };
  return { tipo: 'ailab' };
}

export function registraIngressiAmbiente(m: Mediator): void {
  ipcMain.handle(Canali.ambienteLeggi, async (_e, livello: unknown) => aRispostaIpc(await m.invia(new AmbienteLivelloQuery(aLivello(livello))), ambienteDto));
  ipcMain.handle(Canali.ambienteImposta, async (_e, livello: unknown, valori: unknown) => aRispostaIpc(await m.invia(new ImpostaAmbienteCommand(aLivello(livello), valori)), ambienteDto));
}
