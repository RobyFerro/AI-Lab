import type { TestoCodificato } from '../../domain/Shared/TestoCodificato';
import { appError, type AppError } from '../Common/Errors/AppError';

export const EstensioniErrors = {
  ManifestoAssente: (cartella: string): AppError =>
    appError('EST_001', 'estensioni.manifesto.missing', `Nella cartella «${cartella}» non c’è un package.json.`, 'Validation', undefined, { cartella }),
  ManifestoIlleggibile: (cartella: string, dettaglio: string): AppError =>
    appError('EST_002', 'estensioni.manifesto.unreadable', `Il package.json di «${cartella}» non si legge.`, 'Validation', dettaglio, { cartella }),
  ManifestoNonValido: (nome: string, motivo: TestoCodificato): AppError =>
    appError('EST_003', 'estensioni.manifesto.invalid', `Il package.json di «${nome}» non va: ${motivo.testo}`, 'Validation', undefined, { nome, motivo }),
  Incompatibile: (nome: string, motore: string, versione: string): AppError =>
    appError('EST_004', 'estensioni.versione.incompatible', `«${nome}» funziona con AI Lab ${motore}, non con la ${versione}.`, 'Validation', undefined, { nome, motore, versione }),
  PrincipaleAssente: (nome: string, principale: string): AppError =>
    appError('EST_005', 'estensioni.principale.missing', `Il file «${principale}» di «${nome}» non esiste.`, 'Validation', undefined, { nome, principale }),
  GiaPresente: (id: string, cartella: string): AppError =>
    appError('EST_006', 'estensioni.id.conflict', `L’estensione «${id}» è già caricata da «${cartella}».`, 'Conflict', undefined, { id, cartella }),
  NonTrovata: (id: string): AppError =>
    appError('EST_007', 'estensioni.id.notfound', `Nessuna estensione «${id}».`, 'NotFound', undefined, { id }),
  NonTogliibile: (nome: string): AppError =>
    appError('EST_008', 'estensioni.togli.forbidden', `«${nome}» è installata, non caricata da una cartella: si può solo spegnere.`, 'Validation', undefined, { nome }),
  CartellaInesistente: (cartella: string): AppError =>
    appError('EST_009', 'estensioni.cartella.missing', `La cartella «${cartella}» non esiste.`, 'Validation', undefined, { cartella }),
};
