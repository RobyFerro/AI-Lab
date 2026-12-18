import { ipcMain, shell } from 'electron';
import type { Result } from '../../application/Common/Results/Result';
import type { ImpostazioniVista } from '../../application/Progetti/Queries/ImpostazioniProgetto/ImpostazioniProgettoQuery';
import type { Mediator } from '../../application/Common/Cqrs/Mediator';
import { AggiungiProgettoCommand } from '../../application/Progetti/Commands/AggiungiProgetto/AggiungiProgettoCommand';
import { CreaProgettoCommand } from '../../application/Progetti/Commands/CreaProgetto/CreaProgettoCommand';
import { ImpostaProgettoCommand } from '../../application/Progetti/Commands/ImpostaProgetto/ImpostaProgettoCommand';
import { TogliProgettoCommand } from '../../application/Progetti/Commands/TogliProgetto/TogliProgettoCommand';
import { EsaminaCartellaQuery } from '../../application/Progetti/Queries/EsaminaCartella/EsaminaCartellaQuery';
import { ElencoProgettiQuery } from '../../application/Progetti/Queries/ElencoProgetti/ElencoProgettiQuery';
import { ImpostazioniProgettoQuery } from '../../application/Progetti/Queries/ImpostazioniProgetto/ImpostazioniProgettoQuery';
import { Canali } from '../contracts/api';
import { progettoCreatoDto } from '../risposte/Dto';
import { aRispostaIpc } from '../risposte/RispostaIpc';

const testo = (v: unknown) => (typeof v === 'string' ? v : '');

export function registraIngressiProgetti(m: Mediator): void {
  ipcMain.handle(Canali.progettiElenco, async () => aRispostaIpc(await m.invia(new ElencoProgettiQuery())));
  ipcMain.handle(Canali.progettiCrea, async (_e, dove: unknown, nomeCartella: unknown, nome: unknown, conGit: unknown) =>
    aRispostaIpc(await m.invia(new CreaProgettoCommand(String(dove ?? ''), String(nomeCartella ?? ''), String(nome ?? ''), conGit === true)), progettoCreatoDto));
  ipcMain.handle(Canali.progettiAggiungi, async (_e, cartella: string, nome: string) =>
    aRispostaIpc(await m.invia(new AggiungiProgettoCommand(String(cartella ?? ''), String(nome ?? '')))));
  ipcMain.handle(Canali.progettiEsamina, async (_e, cartella: string) => aRispostaIpc(await m.invia(new EsaminaCartellaQuery(String(cartella ?? '')))));
  ipcMain.handle(Canali.progettiImpostazioni, async (_e, id: string) => aRispostaIpc(await m.invia(new ImpostazioniProgettoQuery(String(id)))));
  ipcMain.handle(Canali.progettiImposta, async (_e, id: string, d: Record<string, unknown> | null) =>
    aRispostaIpc(await m.invia(new ImpostaProgettoCommand(String(id), {
      nome: testo(d?.nome), agentePredefinito: testo(d?.agentePredefinito), modello: testo(d?.modello),
      doveLavorano: testo(d?.doveLavorano), comandoPreparazione: testo(d?.comandoPreparazione), note: testo(d?.note),
    }))));
  // Si apre solo la cartella di un progetto che AI Lab conosce: il percorso lo dà il caso d'uso, non il renderer.
  ipcMain.handle(Canali.progettiMostraCartella, async (_e, id: string) => {
    const r: Result<ImpostazioniVista> = await m.invia(new ImpostazioniProgettoQuery(String(id)));
    if (r.ok) await shell.openPath(r.value.progetto.cartella);
    return aRispostaIpc(r, () => undefined);
  });
  ipcMain.handle(Canali.progettiTogli, async (_e, id: string) => aRispostaIpc(await m.invia(new TogliProgettoCommand(String(id)))));
}
