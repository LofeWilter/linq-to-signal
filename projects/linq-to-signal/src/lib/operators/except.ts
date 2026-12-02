import { createArrayOperator } from '../core/create-operator';
import type { ArrayOperator, Source } from '../core/types';

/**
 * Distinct elements (SameValueZero) of the sequence that do NOT appear in `other`,
 * in source order. Reacts to both.
 *
 * @category Sets
 * @linq Except
 *
 * @example
 * pipe(allTags, except(usedTags));
 */
export function except<T>(other: Source<T>): ArrayOperator<T> {
  return createArrayOperator(
    (items) => {
      const others = new Set(other());
      return [...new Set(items)].filter((item) => !others.has(item));
    },
    { debugName: 'except' },
  );
}
