import type { TestoCodificato } from '../../domain/Shared/TestoCodificato';
import { appError, type AppError } from '../Common/Errors/AppError';

export const AmbienteErrors = {
  // Senza nome il motivo riguarda tutto il livello: il messaggio ha un'altra forma (context «generale» per i cataloghi).
  ValoreNonValido: (nome: string, motivo: TestoCodificato): AppError =>
    appError('AMB_001', 'ambiente.valore.invalid', nome ? `«${nome}»: ${motivo.testo}` : `Opzioni di Claude non valide: ${motivo.testo}`, 'Validation', undefined,
      nome ? { nome, motivo } : { motivo, context: 'generale' }),
};
