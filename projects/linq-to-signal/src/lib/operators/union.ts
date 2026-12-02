import { createArrayOperator } from '../core/create-operator';
import type { ArrayOperator, Source } from '../core/types';

/**
 * Distinct elements (SameValueZero) of both sequences, source first. Reacts to both.
 *
 * @category Sets
 * @linq Union
 *
 * @example
 * pipe(localTags, union(remoteTags));
 */
export function union<T>(other: Source<T>): ArrayOperator<T> {
  return createArrayOperator(
    (items) => {
      const result = new Set(items);
      for (const item of other()) result.add(item);
      return [...result];
    },
    { debugName: 'union' },
  );
}
