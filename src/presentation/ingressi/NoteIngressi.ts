import { ipcMain } from 'electron';
import type { Mediator } from '../../application/Common/Cqrs/Mediator';
import { CreaNotaCommand } from '../../application/Note/Commands/CreaNota/CreaNotaCommand';
import { EliminaNotaCommand } from '../../application/Note/Commands/EliminaNota/EliminaNotaCommand';
import { SalvaNotaCommand } from '../../application/Note/Commands/SalvaNota/SalvaNotaCommand';
import { ElencoNoteQuery } from '../../application/Note/Queries/ElencoNote/ElencoNoteQuery';
import { LeggiNotaQuery } from '../../application/Note/Queries/LeggiNota/LeggiNotaQuery';
import { Canali } from '../contracts/api';
import { aRispostaIpc } from '../risposte/RispostaIpc';

const s = (x: unknown) => String(x ?? '');

export function registraIngressiNote(m: Mediator): void {
  ipcMain.handle(Canali.noteElenco, async (_e, idProgetto: string) => aRispostaIpc(await m.invia(new ElencoNoteQuery(s(idProgetto)))));
  ipcMain.handle(Canali.noteLeggi, async (_e, idProgetto: string, nome: string) => aRispostaIpc(await m.invia(new LeggiNotaQuery(s(idProgetto), s(nome)))));
  ipcMain.handle(Canali.noteCrea, async (_e, idProgetto: string, titolo: string) => aRispostaIpc(await m.invia(new CreaNotaCommand(s(idProgetto), s(titolo)))));
  ipcMain.handle(Canali.noteSalva, async (_e, idProgetto: string, nome: string, testo: string, versione: string) =>
    aRispostaIpc(await m.invia(new SalvaNotaCommand(s(idProgetto), s(nome), s(testo), s(versione)))));
  ipcMain.handle(Canali.noteElimina, async (_e, idProgetto: string, nome: string) => aRispostaIpc(await m.invia(new EliminaNotaCommand(s(idProgetto), s(nome)))));
}
