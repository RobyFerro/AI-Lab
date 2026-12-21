import { ipcMain } from 'electron';
import type { Mediator } from '../../application/Common/Cqrs/Mediator';
import { AvviaSessioneCommand } from '../../application/Sessioni/Commands/AvviaSessione/AvviaSessioneCommand';
import { CreaSessioneCommand } from '../../application/Sessioni/Commands/CreaSessione/CreaSessioneCommand';
import { InterrompiSessioneCommand } from '../../application/Sessioni/Commands/InterrompiSessione/InterrompiSessioneCommand';
import { ModelliNotiQuery } from '../../application/Sessioni/Queries/ModelliNoti/ModelliNotiQuery';
import { ConversazioniEsterneQuery } from '../../application/Sessioni/Queries/ConversazioniEsterne/ConversazioniEsterneQuery';
import { RiprendiConversazioneCommand } from '../../application/Sessioni/Commands/RiprendiConversazione/RiprendiConversazioneCommand';
import { NascondiConversazioneCommand } from '../../application/Sessioni/Commands/NascondiConversazione/NascondiConversazioneCommand';
import { TogliSessioneCommand } from '../../application/Sessioni/Commands/TogliSessione/TogliSessioneCommand';
import { RinominaSessioneCommand } from '../../application/Sessioni/Commands/RinominaSessione/RinominaSessioneCommand';
import { ScriviNoteSessioneCommand } from '../../application/Sessioni/Commands/ScriviNoteSessione/ScriviNoteSessioneCommand';
import { NoteSessioneQuery } from '../../application/Sessioni/Queries/NoteSessione/NoteSessioneQuery';
import { ArchiviaSessioneCommand } from '../../application/Sessioni/Commands/ArchiviaSessione/ArchiviaSessioneCommand';
import { FissaSessioneCommand } from '../../application/Sessioni/Commands/FissaSessione/FissaSessioneCommand';
import { ElencoSessioniQuery } from '../../application/Sessioni/Queries/ElencoSessioni/ElencoSessioniQuery';
import { AgentiInstallatiQuery } from '../../application/Sessioni/Queries/AgentiInstallati/AgentiInstallatiQuery';
import { Canali } from '../contracts/api';
import type { SessioneVista } from '../../application/Sessioni/SessioneVista';
import { sessioneDto } from '../risposte/Dto';
import { aRispostaIpc } from '../risposte/RispostaIpc';

export function registraIngressiSessioni(m: Mediator): void {
  ipcMain.handle(Canali.sessioniAgenti, async () => aRispostaIpc(await m.invia(new AgentiInstallatiQuery())));
  ipcMain.handle(Canali.sessioniModelli, async () => aRispostaIpc(await m.invia(new ModelliNotiQuery())));
  ipcMain.handle(Canali.sessioniElenco, async () => aRispostaIpc(await m.invia(new ElencoSessioniQuery()), (l: SessioneVista[]) => l.map(sessioneDto)));
  ipcMain.handle(Canali.sessioniCrea, async (_e, idProgetto: string, nome: string, agente: string, cartella: string, modello: unknown, argomenti: string, nomeAutomatico: unknown) =>
    aRispostaIpc(await m.invia(new CreaSessioneCommand(String(idProgetto), String(nome ?? ''), String(agente), String(cartella ?? ''), typeof modello === 'string' ? modello : undefined, String(argomenti ?? ''), nomeAutomatico === true)), sessioneDto));
  ipcMain.handle(Canali.sessioniAvvia, async (_e, id: string, colonne: number, righe: number, daCapo: unknown) =>
    aRispostaIpc(await m.invia(new AvviaSessioneCommand(String(id), Number(colonne) || 80, Number(righe) || 24, daCapo === true)), sessioneDto));
  ipcMain.handle(Canali.sessioniInterrompi, async (_e, id: string) =>
    aRispostaIpc(await m.invia(new InterrompiSessioneCommand(String(id)))));
  ipcMain.handle(Canali.sessioniTogli, async (_e, id: string) => aRispostaIpc(await m.invia(new TogliSessioneCommand(String(id)))));
  ipcMain.handle(Canali.sessioniArchivia, async (_e, id: unknown, archiviata: unknown) => aRispostaIpc(await m.invia(new ArchiviaSessioneCommand(String(id), archiviata === true)), sessioneDto));
  ipcMain.handle(Canali.sessioniFissa, async (_e, id: unknown, fissata: unknown) => aRispostaIpc(await m.invia(new FissaSessioneCommand(String(id), fissata === true)), sessioneDto));
  ipcMain.handle(Canali.sessioniRinomina, async (_e, id: unknown, nome: unknown) => aRispostaIpc(await m.invia(new RinominaSessioneCommand(String(id), String(nome ?? ''))), sessioneDto));
  ipcMain.handle(Canali.sessioniNote, async (_e, id: unknown) => aRispostaIpc(await m.invia(new NoteSessioneQuery(String(id)))));
  ipcMain.handle(Canali.sessioniScriviNote, async (_e, id: unknown, testo: unknown) => aRispostaIpc(await m.invia(new ScriviNoteSessioneCommand(String(id), typeof testo === 'string' ? testo : ''))));
  ipcMain.handle(Canali.sessioniConversazioniEsterne, async (_e, idProgetto: unknown) => aRispostaIpc(await m.invia(new ConversazioniEsterneQuery(String(idProgetto ?? '')))));
  ipcMain.handle(Canali.sessioniRiprendiConversazione, async (_e, idProgetto: unknown, idConversazione: unknown, nome: unknown) => aRispostaIpc(await m.invia(new RiprendiConversazioneCommand(String(idProgetto ?? ''), String(idConversazione ?? ''), String(nome ?? ''))), sessioneDto));
  ipcMain.handle(Canali.sessioniNascondiConversazione, async (_e, idProgetto: unknown, idConversazione: unknown) => aRispostaIpc(await m.invia(new NascondiConversazioneCommand(String(idProgetto ?? ''), String(idConversazione ?? '')))));
}
