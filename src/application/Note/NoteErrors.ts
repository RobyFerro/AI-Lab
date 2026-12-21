import { appError, type AppError } from '../Common/Errors/AppError';

export const NoteErrors = {
  NomeNonValido: (nome: string): AppError =>
    appError('NOT_001', 'note.name.invalid', `«${nome}» non è il nome di una nota (un file .md nella cartella delle note).`, 'Validation', undefined, { nome }),
  TitoloNonValido: (): AppError =>
    appError('NOT_002', 'note.title.invalid', 'Il titolo della nota è vuoto, va su più righe o supera 120 caratteri.', 'Validation'),
  NonTrovata: (nome: string): AppError =>
    appError('NOT_003', 'note.notFound', `La nota «${nome}» non esiste più.`, 'NotFound', undefined, { nome }),
  NonModificabile: (nome: string): AppError =>
    appError('NOT_004', 'note.notEditable', `«${nome}» non è in UTF-8 o supera 2 MB: AI Lab non la modifica.`, 'Validation', undefined, { nome }),
  CambiataSulDisco: (nome: string): AppError =>
    appError('NOT_005', 'note.changedOnDisk', `«${nome}» è cambiata sul disco dopo che l'hai aperta.`, 'Conflict', undefined, { nome }),
  ImmaginiIncorporate: (nome: string): AppError =>
    appError('NOT_006', 'note.embeddedImages', `«${nome}» contiene immagini incorporate nel testo: AI Lab non le salva nel repository.`, 'Validation', undefined, { nome }),
  ScritturaFallita: (nome: string, dettaglio: string): AppError =>
    appError('NOT_007', 'note.writeFailed', `Non riesco a scrivere «${nome}» (sola lettura o aperta da un altro programma).`, 'Failure', dettaglio, { nome }),
  TroppeNote: (): AppError =>
    appError('NOT_008', 'note.tooMany', 'Ci sono già troppe note con questo titolo: scegline un altro.', 'Conflict'),
};
