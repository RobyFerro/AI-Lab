import { tuttiIModelliNoti } from '../../../../domain/Sessioni/Policies/ModelliNoti';
import { definisciHandler, type RequestHandler } from '../../../Common/Cqrs/Request';
import { Result } from '../../../Common/Results/Result';
import { ModelliNotiQuery } from './ModelliNotiQuery';

export class ModelliNotiHandler implements RequestHandler<ModelliNotiQuery, Result<Readonly<Record<string, readonly string[]>>>> {
  async handle(_q: ModelliNotiQuery): Promise<Result<Readonly<Record<string, readonly string[]>>>> {
    return Result.success(tuttiIModelliNoti());
  }
}

export const definizione = definisciHandler(ModelliNotiQuery.tipo, () => new ModelliNotiHandler());
