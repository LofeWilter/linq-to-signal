import { createArrayOperator } from '../core/create-operator';
import type { ArrayOperator } from '../core/types';

/**
 * Returns the elements in reverse order, without mutating the source. Empty -> `[]`.
 * After `orderBy`, this is not a stable descending sort (equal keys come out reversed),
 * and the result is a plain `Query` (no `thenBy`); use `orderByDescending` instead.
 *
 * @category Ordering
 * @linq Reverse
 *
 * @example
 * pipe(messages, reverse());
 */
export function reverse<T>(): ArrayOperator<T> {
  return createArrayOperator((items) => items.toReversed(), { debugName: 'reverse' });
}
