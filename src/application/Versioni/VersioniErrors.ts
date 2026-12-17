import { appError, type AppError } from '../Common/Errors/AppError';

export const VersioniErrors = {
  NomeWorktreeNonValido: (): AppError =>
    appError('VER_001', 'versioni.worktree.nome.invalid', 'Il nome del worktree non è valido.', 'Validation', 'Lettere minuscole, cifre, «-», «_» e «.», da 1 a 60 caratteri.'),
  SenzaGit: (progetto: string): AppError =>
    appError('VER_002', 'versioni.git.missing', `«${progetto}» non è un repository Git: non ha worktree.`, 'Validation'),
  GitFallito: (operazione: string, uscita: string): AppError =>
    appError('VER_003', 'versioni.git.failure', `Git non è riuscito a ${operazione}.`, 'Unavailable', uscita.trim().slice(0, 500)),
  CopiaNonTrovata: (percorso: string): AppError =>
    appError('VER_004', 'versioni.copia.notFound', `Nessuna copia di lavoro del progetto in «${percorso}».`, 'NotFound'),
  CopiaNonRimovibile: (motivo: string): AppError =>
    appError('VER_005', 'versioni.copia.conflict', `Questa copia di lavoro non si può rimuovere: ${motivo}`, 'Conflict'),
  MessaggioVuoto: (): AppError =>
    appError('VER_007', 'versioni.commit.messaggio.invalid', 'Il messaggio del commit è vuoto o troppo lungo.', 'Validation', 'Da 1 a 5000 caratteri.'),
  NessunFile: (): AppError =>
    appError('VER_008', 'versioni.commit.file.missing', 'Nessun file scelto per il commit.', 'Validation'),
  PercorsoNonValido: (percorso: string): AppError =>
    appError('VER_009', 'versioni.percorso.invalid', `«${percorso}» non è un percorso dentro la copia di lavoro.`, 'Validation'),
  SenzaCopia: (cartella: string): AppError =>
    appError('VER_010', 'versioni.copia.missing', `«${cartella}» non è dentro un repository Git.`, 'Validation'),
  RamoNonValido: (ramo: string): AppError =>
    appError('VER_006', 'versioni.ramo.invalid', `«${ramo}» non è un nome di ramo valido.`, 'Validation'),
  PreparazioneFallita: (comando: string, uscita: string): AppError =>
    appError('VER_011', 'versioni.preparazione.failed', `Il comando di preparazione «${comando}» non è riuscito.`, 'Failure', uscita),
};
