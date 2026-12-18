import { testoCodificato, type TestoCodificato } from '../../domain/Shared/TestoCodificato';
import { appError, type AppError } from '../Common/Errors/AppError';

/** Perché un agente non parte, quando lo sa AI Lab (altrimenti il motivo è il messaggio del sistema). */
export const MotiviAvvio = {
  nonNelPath: (): TestoCodificato => testoCodificato('nonNelPath', 'programma non trovato nel PATH.'),
  codexAssente: (): TestoCodificato => testoCodificato('codexAssente', 'Codex non è installato o non è nel PATH.'),
  nodeAssente: (): TestoCodificato => testoCodificato('nodeAssente', 'serve Node.js nel PATH per gli hook di Claude Code.'),
};

export const SessioniErrors = {
  NomeNonValido: (): AppError =>
    appError('SES_001', 'sessioni.nome.invalid', 'Il nome della sessione è vuoto o troppo lungo.', 'Validation', 'Da 1 a 80 caratteri.'),
  AgenteSconosciuto: (agente: string): AppError =>
    appError('SES_002', 'sessioni.agente.invalid', `L'agente «${agente}» non è fra quelli che AI Lab sa avviare.`, 'Validation', 'Agenti ammessi: claude, codex, shell.', { agente }),
  SessioneNonTrovata: (id: string): AppError =>
    appError('SES_003', 'sessioni.sessione.notFound', `Nessuna sessione con id «${id}».`, 'NotFound', undefined, { id }),
  AvvioFallito: (comando: string, motivo: TestoCodificato | string): AppError =>
    appError('SES_004', 'sessioni.avvio.failure', `Non è stato possibile avviare «${comando}»: ${typeof motivo === 'string' ? motivo : motivo.testo}`, 'Unavailable', 'Controlla che il programma sia installato e nel PATH.', { comando, motivo }),
  CartellaFuoriProgetto: (cartella: string, progetto: string): AppError =>
    appError('SES_005', 'sessioni.cartella.invalid', `«${cartella}» non è dentro il progetto «${progetto}» né in uno dei suoi worktree.`, 'Validation', undefined, { cartella, progetto }),
  ArgomentiNonValidi: (): AppError =>
    appError('SES_006', 'sessioni.argomenti.invalid', 'Gli argomenti di avvio devono stare su una riga, al massimo 300 caratteri.', 'Validation'),
  SessioneViva: (nome: string): AppError =>
    appError('SES_009', 'sessioni.sessione.conflict', `«${nome}» è ancora aperta: va fermata prima di toglierla.`, 'Conflict', undefined, { nome }),
  CartellaSparita: (cartella: string): AppError =>
    appError('SES_008', 'sessioni.cartella.notFound', `La cartella della sessione non esiste più: ${cartella}`, 'NotFound', 'Forse il worktree è stato rimosso. Crea una sessione nuova nella cartella giusta.', { cartella }),
  ConversazioneGiaInAde: (nome: string): AppError =>
    appError('SES_010', 'sessioni.conversazione.conflict', `Questa conversazione è già in AI Lab, nella sessione «${nome}».`, 'Conflict', undefined, { nome }),
  ConversazioneNonTrovata: (): AppError =>
    appError('SES_011', 'sessioni.conversazione.missing', 'Questa conversazione non è più fra quelle conservate da Claude Code in quella cartella.', 'NotFound'),
  ConversazioneNonDisponibile: (nome: string): AppError =>
    appError('SES_007', 'sessioni.conversazione.notFound', `La conversazione di «${nome}» non è più tra quelle conservate dall'agente.`, 'NotFound', 'La sessione resta salvata: si può avviare da capo.', { nome }),
};
