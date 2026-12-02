import { createArrayOperator } from '../core/create-operator';
import type { ArrayOperator } from '../core/types';

/**
 * Removes duplicates (SameValueZero), keeping the first occurrence.
 *
 * @category Sets
 * @linq Distinct
 *
 * @example
 * pipe(tags, distinct());
 */
export function distinct<T>(): ArrayOperator<T> {
  return createArrayOperator((items) => [...new Set(items)], { debugName: 'distinct' });
}
