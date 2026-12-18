import { appError, type AppError } from '../Common/Errors/AppError';

export const FileErrors = {
  PercorsoNonValido: (percorso: string): AppError =>
    appError('FIL_001', 'file.percorso.invalid', `«${percorso}» non è dentro la cartella della sessione.`, 'Validation', undefined, { percorso }),
  NonTrovato: (percorso: string): AppError =>
    appError('FIL_002', 'file.notFound', `Il file «${percorso}» non esiste più.`, 'NotFound', undefined, { percorso }),
  NonModificabile: (percorso: string): AppError =>
    appError('FIL_003', 'file.notEditable', `«${percorso}» è binario, non è in UTF-8 o supera 2 MB: AI Lab non lo modifica.`, 'Validation', undefined, { percorso }),
  CambiatoSulDisco: (percorso: string): AppError =>
    appError('FIL_004', 'file.changedOnDisk', `«${percorso}» è cambiato sul disco dopo che l'hai aperto (forse l'ha modificato l'agente).`, 'Conflict', undefined, { percorso }),
  ScritturaFallita: (percorso: string, dettaglio: string): AppError =>
    appError('FIL_005', 'file.writeFailed', `Non riesco a scrivere «${percorso}» (sola lettura o aperto da un altro programma).`, 'Failure', dettaglio, { percorso }),
};
