import { appError, type AppError } from '../Common/Errors/AppError';

export const ProgettiErrors = {
  NomeNonValido: (): AppError =>
    appError('PRG_001', 'progetti.nome.invalid', 'Il nome del progetto è vuoto o troppo lungo.', 'Validation', 'Da 1 a 80 caratteri.'),
  CartellaInesistente: (percorso: string): AppError =>
    appError('PRG_002', 'progetti.cartella.notFound', `La cartella «${percorso}» non esiste.`, 'NotFound', undefined, { percorso }),
  CartellaGiaAggiunta: (nome: string): AppError =>
    appError('PRG_003', 'progetti.cartella.conflict', `Questa cartella è già il progetto «${nome}».`, 'Conflict', undefined, { nome }),
  ProgettoNonTrovato: (id: string): AppError =>
    appError('PRG_004', 'progetti.progetto.notFound', `Nessun progetto con id «${id}».`, 'NotFound', undefined, { id }),
  ModelloNonValido: (modello: string): AppError =>
    appError('PRG_005', 'progetti.modello.invalid', `«${modello}» non è un nome di modello valido.`, 'Validation', 'Lettere, cifre, punti, trattini e parentesi quadre; al massimo 80 caratteri.', { modello }),
  ComandoNonValido: (): AppError =>
    appError('PRG_006', 'progetti.comando.invalid', 'Il comando di preparazione deve stare su una riga, al massimo 500 caratteri.', 'Validation'),
  NoteTroppoLunghe: (): AppError =>
    appError('PRG_007', 'progetti.note.invalid', 'Le note superano 4000 caratteri.', 'Validation'),
  SessioniVive: (nome: string, quante: number): AppError =>
    appError('PRG_008', 'progetti.sessioni.conflict', `Il progetto «${nome}» ha ${quante === 1 ? 'una sessione aperta' : `${quante} sessioni aperte`}: fermale prima di toglierlo.`, 'Conflict', undefined, { nome, count: quante }),
  NomeCartellaNonValido: (nome: string): AppError =>
    appError('PRG_010', 'progetti.cartella.nome.invalid', `«${nome}» non è un nome di cartella valido.`, 'Validation', 'Da 1 a 80 caratteri, senza < > : " / \\ | ? * e senza nomi riservati di Windows (CON, NUL, COM1…).', { nome }),
  CartellaGiaEsistente: (percorso: string): AppError =>
    appError('PRG_011', 'progetti.cartella.exists', `La cartella «${percorso}» esiste già.`, 'Conflict', 'Per usarla com\'è, scegli «Cartella esistente».', { percorso }),
  CreazioneFallita: (percorso: string, motivo: string): AppError =>
    appError('PRG_012', 'progetti.cartella.failure', `Non sono riuscito a creare la cartella «${percorso}».`, 'Failure', motivo, { percorso }),
  AgenteNonValido: (agente: string): AppError =>
    appError('PRG_009', 'progetti.agente.invalid', `«${agente}» non è un agente che AI Lab sa avviare.`, 'Validation', undefined, { agente }),
};
