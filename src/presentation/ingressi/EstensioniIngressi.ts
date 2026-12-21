import { ipcMain } from 'electron';
import type { Mediator } from '../../application/Common/Cqrs/Mediator';
import type { Result } from '../../application/Common/Results/Result';
import type { EstensioneVista } from '../../application/Estensioni/Estensioni';
import { CaricaEstensioneCommand } from '../../application/Estensioni/Commands/CaricaEstensione/CaricaEstensioneCommand';
import { ImpostaEstensioneCommand } from '../../application/Estensioni/Commands/ImpostaEstensione/ImpostaEstensioneCommand';
import { RiavviaEstensioniCommand } from '../../application/Estensioni/Commands/RiavviaEstensioni/RiavviaEstensioniCommand';
import { TogliEstensioneCommand } from '../../application/Estensioni/Commands/TogliEstensione/TogliEstensioneCommand';
import { ElencoEstensioniQuery } from '../../application/Estensioni/Queries/ElencoEstensioni/ElencoEstensioniQuery';
import { Canali } from '../contracts/api';
import { estensioneDto } from '../risposte/Dto';
import { aRispostaIpc } from '../risposte/RispostaIpc';

const siNo = (x: unknown) => (typeof x === 'boolean' ? x : undefined);

export function registraIngressiEstensioni(m: Mediator): void {
  ipcMain.handle(Canali.estensioniElenco, async () => aRispostaIpc(await m.invia<Result<EstensioneVista[]>>(new ElencoEstensioniQuery()), (v) => v.map(estensioneDto)));
  ipcMain.handle(Canali.estensioniCarica, async (_e, cartella: unknown) => aRispostaIpc(await m.invia<Result<EstensioneVista>>(new CaricaEstensioneCommand(String(cartella ?? ''))), estensioneDto));
  ipcMain.handle(Canali.estensioniImposta, async (_e, id: unknown, scelta: unknown) => {
    const s = (scelta && typeof scelta === 'object' ? scelta : {}) as { accesa?: unknown; fidata?: unknown };
    return aRispostaIpc(await m.invia<Result<void>>(new ImpostaEstensioneCommand(String(id ?? ''), siNo(s.accesa), siNo(s.fidata))));
  });
  ipcMain.handle(Canali.estensioniTogli, async (_e, cartella: unknown) => aRispostaIpc(await m.invia<Result<void>>(new TogliEstensioneCommand(String(cartella ?? '')))));
  ipcMain.handle(Canali.estensioniRiavvia, async () => aRispostaIpc(await m.invia<Result<void>>(new RiavviaEstensioniCommand())));
}
