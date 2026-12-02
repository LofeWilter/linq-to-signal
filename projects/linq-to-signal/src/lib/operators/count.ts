import { createScalarOperator } from '../core/create-operator';
import type { Predicate, ScalarOperator } from '../core/types';

/**
 * Number of elements (matching `predicate`, if given).
 *
 * @category Aggregation
 * @linq Count
 *
 * @example
 * const unread = pipe(messages, count((m) => !m.read));
 */
export function count<T>(predicate?: Predicate<T>): ScalarOperator<T, number> {
  return createScalarOperator(
    (items) => {
      if (!predicate) return items.length;
      let matches = 0;
      for (const [i, item] of items.entries()) {
        if (predicate(item, i)) matches++;
      }
      return matches;
    },
    { debugName: 'count' },
  );
}
