import { appError, type AppError } from '../Common/Errors/AppError';

export const AmbienteErrors = {
  ValoreNonValido: (nome: string, motivo: string): AppError =>
    appError('AMB_001', 'ambiente.valore.invalid', nome ? `«${nome}»: ${motivo}` : `Opzioni di Claude non valide: ${motivo}`, 'Validation'),
};
