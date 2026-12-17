import type { Query } from '../../../Common/Cqrs/Request';
import type { Result } from '../../../Common/Results/Result';
import type { ReportVista } from '../../ReportVista';

export class ReportSessioneQuery implements Query<Result<ReportVista>> {
  static readonly tipo = 'Consumi.ReportSessione';
  readonly tipo = ReportSessioneQuery.tipo;
  /** giorno: data locale AAAA-MM-GG per la parte «oggi». */
  constructor(readonly idSessione: string, readonly giorno: string) {}
}
