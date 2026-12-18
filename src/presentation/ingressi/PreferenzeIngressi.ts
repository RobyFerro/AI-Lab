import { ipcMain } from 'electron';
import type { Mediator } from '../../application/Common/Cqrs/Mediator';
import { ImpostaPreferenzaCommand } from '../../application/Preferenze/Commands/ImpostaPreferenza/ImpostaPreferenzaCommand';
import { PreferenzeQuery } from '../../application/Preferenze/Queries/Preferenze/PreferenzeQuery';
import { Canali } from '../contracts/api';
import { preferenzeDto } from '../lingua/i18n';
import { aRispostaIpc } from '../risposte/RispostaIpc';

export function registraIngressiPreferenze(m: Mediator): void {
  ipcMain.handle(Canali.preferenzeLeggi, async () => aRispostaIpc(await m.invia(new PreferenzeQuery()), preferenzeDto));
  ipcMain.handle(Canali.preferenzeImposta, async (_e, chiave: unknown, valore: unknown) => aRispostaIpc(await m.invia(new ImpostaPreferenzaCommand(String(chiave ?? ''), String(valore ?? ''))), preferenzeDto));
}
