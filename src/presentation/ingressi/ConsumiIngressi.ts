import { ipcMain } from 'electron';
import type { Mediator } from '../../application/Common/Cqrs/Mediator';
import { ConsumiOggiQuery } from '../../application/Consumi/Queries/ConsumiOggi/ConsumiOggiQuery';
import { ConsumiProgettoQuery } from '../../application/Consumi/Queries/ConsumiProgetto/ConsumiProgettoQuery';
import { AttivitaProgettoQuery } from '../../application/Consumi/Queries/AttivitaProgetto/AttivitaProgettoQuery';
import { ReportSessioneQuery } from '../../application/Consumi/Queries/ReportSessione/ReportSessioneQuery';
import { Canali } from '../contracts/api';
import { reportDto } from '../risposte/Dto';
import { aRispostaIpc } from '../risposte/RispostaIpc';

export function registraIngressiConsumi(m: Mediator): void {
  ipcMain.handle(Canali.consumiReport, async (_e, id: string, giorno: string) => aRispostaIpc(await m.invia(new ReportSessioneQuery(String(id), String(giorno))), reportDto));
  ipcMain.handle(Canali.consumiProgetto, async (_e, id: string, giorno: string) => aRispostaIpc(await m.invia(new ConsumiProgettoQuery(String(id), String(giorno)))));
  ipcMain.handle(Canali.consumiAttivita, async (_e, id: string, giorno: string) => aRispostaIpc(await m.invia(new AttivitaProgettoQuery(String(id), String(giorno)))));
  ipcMain.handle(Canali.consumiOggi, async (_e, giorno: string) => aRispostaIpc(await m.invia(new ConsumiOggiQuery(String(giorno)))));
}
