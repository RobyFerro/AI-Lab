import type { TestoCodificato } from '../../domain/Shared/TestoCodificato';
import { appError, type AppError } from '../Common/Errors/AppError';

export const PreferenzeErrors = {
  ChiaveSconosciuta: (chiave: string): AppError =>
    appError('PRF_001', 'preferenze.chiave.invalid', `«${chiave}» non è una preferenza di AI Lab.`, 'Validation', undefined, { chiave }),
  ValoreNonValido: (motivo: TestoCodificato): AppError =>
    appError('PRF_002', 'preferenze.valore.invalid', `Valore non valido: ${motivo.testo}`, 'Validation', undefined, { motivo }),
  ProgrammaNonTrovato: (percorso: string): AppError =>
    appError('PRF_003', 'preferenze.programma.notFound', `Il programma «${percorso}» non esiste.`, 'NotFound', undefined, { percorso }),
};
