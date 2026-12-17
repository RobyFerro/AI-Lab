import type { Attribuzione } from '../Policies/Attribuzione';

export interface IRepositoryAttribuzioni {
  /** Se l'hash è già attribuito non cambia nulla. */
  registra(a: Attribuzione): void;
  perSessioni(idSessioni: readonly string[]): Attribuzione[];
}
