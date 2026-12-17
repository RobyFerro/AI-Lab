import { randomUUID } from 'node:crypto';
import type { IGeneratoreId, ILog, IOrologio } from '../../application/Common/Porte/IOrologio';

export const orologioDiSistema: IOrologio = { adesso: () => new Date().toISOString() };
export const generatoreUuid: IGeneratoreId = { nuovo: () => randomUUID() };
export const logSuConsole: ILog = {
  info: (messaggio, dati) => console.log(`[ade] ${messaggio}`, dati ?? ''),
};
