import type { Query } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';
import type { VoceCartella } from '../../ILettoreFile';

export interface AlberoVista { readonly radice: string; readonly voci: readonly VoceCartella[] }

export class AlberoFileQuery implements Query<Result<AlberoVista>> {
  static readonly tipo = 'File.Albero';
  readonly tipo = AlberoFileQuery.tipo;
  /** sottocartella: relativa alla cartella della sessione; vuota per la radice. */
  constructor(readonly idSessione: string, readonly sottocartella: string) {}
}
