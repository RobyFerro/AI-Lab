import { ipcMain } from 'electron';
import type { Mediator } from '../../application/Common/Cqrs/Mediator';
import { CreaWorktreeCommand } from '../../application/Versioni/Commands/CreaWorktree/CreaWorktreeCommand';
import { RimuoviWorktreeCommand } from '../../application/Versioni/Commands/RimuoviWorktree/RimuoviWorktreeCommand';
import { CopieDiLavoroQuery } from '../../application/Versioni/Queries/CopieDiLavoro/CopieDiLavoroQuery';
import { CommitCommand } from '../../application/Versioni/Commands/Commit/CommitCommand';
import { AggiornaCopiaCommand } from '../../application/Versioni/Commands/AggiornaCopia/AggiornaCopiaCommand';
import { CambiaRamoCommand } from '../../application/Versioni/Commands/CambiaRamo/CambiaRamoCommand';
import { ScaricaCommand } from '../../application/Versioni/Commands/Scarica/ScaricaCommand';
import { RamiQuery } from '../../application/Versioni/Queries/Rami/RamiQuery';
import { RipristinaFileCommand } from '../../application/Versioni/Commands/RipristinaFile/RipristinaFileCommand';
import { CronologiaQuery, FileDelCommitQuery } from '../../application/Versioni/Queries/Cronologia/CronologiaQuery';
import { ModificheSessioneQuery } from '../../application/Versioni/Queries/ModificheSessione/ModificheSessioneQuery';
import { Canali } from '../contracts/api';
import { aBersaglio } from './Bersaglio';
import { rimozioneDto, worktreeCreatoDto } from '../risposte/Dto';
import { aRispostaIpc } from '../risposte/RispostaIpc';

export function registraIngressiVersioni(m: Mediator): void {
  ipcMain.handle(Canali.versioniCopie, async (_e, idProgetto: string, dettaglio: boolean) => aRispostaIpc(await m.invia(new CopieDiLavoroQuery(String(idProgetto), dettaglio === true))));
  ipcMain.handle(Canali.versioniCreaWorktree, async (_e, idProgetto: string, nome: string, ramo: string, partiDa: unknown, copiaLocali: unknown, comando: unknown, daRemoto: unknown) =>
    aRispostaIpc(await m.invia(new CreaWorktreeCommand(String(idProgetto), String(nome ?? ''), String(ramo ?? ''), typeof partiDa === 'string' ? partiDa : '', copiaLocali !== false, typeof comando === 'string' ? comando : undefined, daRemoto === true)), worktreeCreatoDto));
  ipcMain.handle(Canali.versioniRimuoviWorktree, async (_e, idProgetto: string, percorso: string, perdiModifiche: unknown, eliminaRamo: unknown) =>
    aRispostaIpc(await m.invia(new RimuoviWorktreeCommand(String(idProgetto), String(percorso ?? ''), perdiModifiche === true, eliminaRamo === true)), rimozioneDto));
  ipcMain.handle(Canali.versioniModifiche, async (_e, id: unknown, giorno: string) => aRispostaIpc(await m.invia(new ModificheSessioneQuery(aBersaglio(id), String(giorno)))));
  ipcMain.handle(Canali.versioniCommit, async (_e, id: unknown, percorsi: unknown, messaggio: string, correggi: boolean, invia: boolean) =>
    aRispostaIpc(await m.invia(new CommitCommand(aBersaglio(id), Array.isArray(percorsi) ? percorsi.map(String) : [], String(messaggio ?? ''), correggi === true, invia === true))));
  ipcMain.handle(Canali.versioniRipristina, async (_e, id: unknown, percorsi: unknown) =>
    aRispostaIpc(await m.invia(new RipristinaFileCommand(aBersaglio(id), Array.isArray(percorsi) ? percorsi.map(String) : []))));
  ipcMain.handle(Canali.versioniCronologia, async (_e, id: unknown, limite: number, tutti: unknown) => aRispostaIpc(await m.invia(new CronologiaQuery(aBersaglio(id), Number(limite) || 100, tutti === true))));
  ipcMain.handle(Canali.versioniFileCommit, async (_e, id: unknown, hash: string) => aRispostaIpc(await m.invia(new FileDelCommitQuery(aBersaglio(id), String(hash ?? '')))));
  ipcMain.handle(Canali.versioniAggiorna, async (_e, id: unknown) => aRispostaIpc(await m.invia(new AggiornaCopiaCommand(aBersaglio(id)))));
  ipcMain.handle(Canali.versioniScarica, async (_e, id: unknown) => aRispostaIpc(await m.invia(new ScaricaCommand(aBersaglio(id)))));
  ipcMain.handle(Canali.versioniRami, async (_e, id: unknown) => aRispostaIpc(await m.invia(new RamiQuery(aBersaglio(id)))));
  ipcMain.handle(Canali.versioniCambiaRamo, async (_e, id: unknown, ramo: unknown) => aRispostaIpc(await m.invia(new CambiaRamoCommand(aBersaglio(id), String(ramo ?? '')))));
}
