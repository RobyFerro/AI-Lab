import { testoCodificato, type TestoCodificato } from '../../domain/Shared/TestoCodificato';
import { appError, type AppError } from '../Common/Errors/AppError';

/** Cosa stava facendo Git quando non è riuscito: completa «Git non è riuscito a …». */
export const OperazioniGit = {
  creaWorktree: () => testoCodificato('creaWorktree', 'creare il worktree'),
  aggiornaRamo: () => testoCodificato('aggiornaRamo', 'aggiornare il ramo dal remoto'),
  preparaCommit: () => testoCodificato('preparaCommit', 'preparare i file per il commit'),
  commit: () => testoCodificato('commit', 'fare il commit'),
  ripristina: () => testoCodificato('ripristina', 'ripristinare i file'),
  cancellaNuovi: () => testoCodificato('cancellaNuovi', 'cancellare i file non versionati'),
  push: () => testoCodificato('push', 'inviare i commit al remoto'),
  creaRepository: () => testoCodificato('creaRepository', 'creare il repository'),
  pull: () => testoCodificato('pull', 'aggiornare dal remoto'),
  pullAvantiVeloce: () => testoCodificato('pullAvantiVeloce', 'aggiornare dal remoto (solo avanti veloce)'),
  scarica: () => testoCodificato('scarica', 'scaricare lo stato del remoto'),
  cambiaRamo: (ramo: string) => testoCodificato('cambiaRamo', `passare al ramo ${ramo}`, { ramo }),
  rimuoviWorktree: () => testoCodificato('rimuoviWorktree', 'rimuovere il worktree'),
  eliminaRamo: (ramo: string) => testoCodificato('eliminaRamo', `eliminare il ramo ${ramo}`, { ramo }),
};

/** Le uscite scritte da AI Lab al posto di Git (le altre sono il testo di Git, che non si traduce). */
export const UsciteGit = {
  senzaRemoto: () => testoCodificato('senzaRemoto', 'Questo ramo non segue un ramo del remoto: non c\'è niente da cui aggiornarlo. Il primo «Commit e push…» lo collega.'),
  nessunRemoto: () => testoCodificato('nessunRemoto', 'Questo repository non ha un remoto da cui scaricare.'),
  senzaRisposta: (secondi: number) => testoCodificato('senzaRisposta', `nessuna risposta dal remoto entro ${secondi} secondi`, { secondi }),
};

/** Perché una copia di lavoro non si può rimuovere. */
export const MotiviCopiaNonRimovibile = {
  principale: () => testoCodificato('principale', 'è la cartella da cui nascono gli altri worktree.'),
  sessioniVive: (nomi: readonly string[]) => testoCodificato('sessioniVive', `ci lavorano ancora ${nomi.map((n) => `«${n}»`).join(', ')}.`, { sessioni: nomi.map((n) => `«${n}»`).join(', ') }),
  modifiche: (quanti: number) => testoCodificato('modifiche', `ha ${quanti} file modificati non ancora in un commit.`, { count: quanti }),
};

export const VersioniErrors = {
  NomeWorktreeNonValido: (): AppError =>
    appError('VER_001', 'versioni.worktree.nome.invalid', 'Il nome del worktree non è valido.', 'Validation', 'Lettere minuscole, cifre, «-», «_» e «.», da 1 a 60 caratteri.'),
  SenzaGit: (progetto: string): AppError =>
    appError('VER_002', 'versioni.git.missing', `«${progetto}» non è un repository Git: non ha worktree.`, 'Validation', undefined, { progetto }),
  GitFallito: (operazione: TestoCodificato, uscita: string | TestoCodificato): AppError => {
    const descrizione = typeof uscita === 'string' ? uscita.trim().slice(0, 500) : uscita.testo;
    return appError('VER_003', 'versioni.git.failure', `Git non è riuscito a ${operazione.testo}.`, 'Unavailable', descrizione, { operazione, uscita: typeof uscita === 'string' ? descrizione : uscita });
  },
  CopiaNonTrovata: (percorso: string): AppError =>
    appError('VER_004', 'versioni.copia.notFound', `Nessuna copia di lavoro del progetto in «${percorso}».`, 'NotFound', undefined, { percorso }),
  CopiaNonRimovibile: (motivo: TestoCodificato): AppError =>
    appError('VER_005', 'versioni.copia.conflict', `Questa copia di lavoro non si può rimuovere: ${motivo.testo}`, 'Conflict', undefined, { motivo }),
  MessaggioVuoto: (): AppError =>
    appError('VER_007', 'versioni.commit.messaggio.invalid', 'Il messaggio del commit è vuoto o troppo lungo.', 'Validation', 'Da 1 a 5000 caratteri.'),
  NessunFile: (): AppError =>
    appError('VER_008', 'versioni.commit.file.missing', 'Nessun file scelto per il commit.', 'Validation'),
  PercorsoNonValido: (percorso: string): AppError =>
    appError('VER_009', 'versioni.percorso.invalid', `«${percorso}» non è un percorso dentro la copia di lavoro.`, 'Validation', undefined, { percorso }),
  SenzaCopia: (cartella: string): AppError =>
    appError('VER_010', 'versioni.copia.missing', `«${cartella}» non è dentro un repository Git.`, 'Validation', undefined, { cartella }),
  RamoNonValido: (ramo: string): AppError =>
    appError('VER_006', 'versioni.ramo.invalid', `«${ramo}» non è un nome di ramo valido.`, 'Validation', undefined, { ramo }),
  RamoNonTrovato: (ramo: string): AppError =>
    appError('VER_012', 'versioni.ramo.notFound', `Nel repository non c'è un ramo «${ramo}».`, 'NotFound', undefined, { ramo }),
  PreparazioneFallita: (comando: string, uscita: string): AppError =>
    appError('VER_011', 'versioni.preparazione.failed', `Il comando di preparazione «${comando}» non è riuscito.`, 'Failure', uscita, { comando }),
};
