import { createArrayOperator } from '../core/create-operator';
import type { ArrayOperator, Selector } from '../core/types';

/**
 * Projects every element.
 *
 * Returning new objects (`(u) => ({ ...u })`) defeats equality: everything downstream
 * recomputes. Select primitives or existing references when you can.
 *
 * @category Projection
 * @linq Select
 *
 * @example
 * pipe(users, select((u) => u.name));
 */
export function select<T, R>(selector: Selector<T, R>): ArrayOperator<T, R> {
  return createArrayOperator((items) => items.map(selector), { debugName: 'select' });
}
