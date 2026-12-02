import { createScalarOperator } from '../core/create-operator';
import type { Predicate, ScalarOperator } from '../core/types';

/**
 * `true` if every element matches `predicate` (also `true` for an empty sequence).
 *
 * @category Quantifiers
 * @linq All
 *
 * @example
 * const allPaid = pipe(invoices, all((i) => i.paid));
 */
export function all<T>(predicate: Predicate<T>): ScalarOperator<T, boolean> {
  return createScalarOperator((items) => items.every(predicate), { debugName: 'all' });
}
