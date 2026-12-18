import { appError, type AppError } from '../Common/Errors/AppError';

export const HarnessErrors = {
  AgenteSenzaHarness: (agente: string): AppError =>
    appError('HRN_001', 'harness.agente.invalid', `«${agente}» non ha un harness da leggere.`, 'Validation', 'Agenti con harness: claude, codex.', { agente }),
  FileNonDelHarness: (percorso: string): AppError =>
    appError('HRN_002', 'harness.file.forbidden', `«${percorso}» non è un file del harness di questo progetto.`, 'Validation', undefined, { percorso }),
};
