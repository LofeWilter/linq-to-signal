import { createArrayOperator } from '../core/create-operator';
import type { ArrayOperator, Source } from '../core/types';

/**
 * Distinct elements (SameValueZero) of the sequence that also appear in `other`,
 * in source order. Reacts to both.
 *
 * @category Sets
 * @linq Intersect
 *
 * @example
 * pipe(myTags, intersect(filterTags));
 */
export function intersect<T>(other: Source<T>): ArrayOperator<T> {
  return createArrayOperator(
    (items) => {
      const others = new Set(other());
      return [...new Set(items)].filter((item) => others.has(item));
    },
    { debugName: 'intersect' },
  );
}
