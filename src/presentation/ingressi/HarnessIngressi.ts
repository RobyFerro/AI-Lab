import { ipcMain, shell } from 'electron';
import type { Mediator } from '../../application/Common/Cqrs/Mediator';
import type { Result } from '../../application/Common/Results/Result';
import { AnteprimaFileQuery } from '../../application/Harness/Queries/AnteprimaFile/AnteprimaFileQuery';
import { HarnessQuery } from '../../application/Harness/Queries/Harness/HarnessQuery';
import { Canali } from '../contracts/api';
import { harnessDto } from '../risposte/Dto';
import { aRispostaIpc } from '../risposte/RispostaIpc';

export function registraIngressiHarness(m: Mediator): void {
  ipcMain.handle(Canali.harnessLeggi, async (_e, id: string, agente: string) => aRispostaIpc(await m.invia(new HarnessQuery(String(id), String(agente))), harnessDto));
  ipcMain.handle(Canali.harnessAnteprima, async (_e, id: string, agente: string, percorso: string) =>
    aRispostaIpc(await m.invia(new AnteprimaFileQuery(String(id), String(agente), String(percorso)))));
  // Aprire un file è del sistema operativo, ma solo dopo che il caso d'uso ha confermato che è del harness.
  ipcMain.handle(Canali.harnessApri, async (_e, id: string, agente: string, percorso: string, modo: string) => {
    const r: Result<string> = await m.invia(new AnteprimaFileQuery(String(id), String(agente), String(percorso)));
    if (r.ok) { if (modo === 'cartella') shell.showItemInFolder(String(percorso)); else await shell.openPath(String(percorso)); }
    return aRispostaIpc(r.ok ? { ok: true as const, value: undefined } : r);
  });
}
