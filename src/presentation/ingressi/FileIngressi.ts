import { ipcMain } from 'electron';
import type { Mediator } from '../../application/Common/Cqrs/Mediator';
import { AlberoFileQuery } from '../../application/File/Queries/AlberoFile/AlberoFileQuery';
import { SalvaFileCommand } from '../../application/File/Commands/SalvaFile/SalvaFileCommand';
import { ContenutoFileQuery } from '../../application/File/Queries/ContenutoFile/ContenutoFileQuery';
import { Canali } from '../contracts/api';
import { aBersaglio } from './Bersaglio';
import { aRispostaIpc } from '../risposte/RispostaIpc';

export function registraIngressiFile(m: Mediator): void {
  ipcMain.handle(Canali.fileAlbero, async (_e, id: string, sotto: string) => aRispostaIpc(await m.invia(new AlberoFileQuery(String(id), String(sotto ?? '')))));
  ipcMain.handle(Canali.fileContenuto, async (_e, id: string, percorso: string, dallaRadice: boolean) =>
    aRispostaIpc(await m.invia(new ContenutoFileQuery(aBersaglio(id), String(percorso ?? ''), dallaRadice === true))));
  ipcMain.handle(Canali.fileSalva, async (_e, id: string, percorso: string, dallaRadice: boolean, testo: string, versione: string) =>
    aRispostaIpc(await m.invia(new SalvaFileCommand(aBersaglio(id), String(percorso ?? ''), dallaRadice === true, String(testo ?? ''), String(versione ?? '')))));
}
