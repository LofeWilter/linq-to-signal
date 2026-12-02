import { createArrayOperator } from '../core/create-operator';
import type { ArrayOperator, KeySelector } from '../core/types';

/**
 * Removes elements whose key (SameValueZero) was already seen, keeping the first one.
 * `key` runs once per element.
 *
 * @category Sets
 * @linq DistinctBy
 *
 * @example
 * pipe(events, distinctBy((e) => e.userId)); // first event per user
 */
export function distinctBy<T, K>(key: KeySelector<T, K>): ArrayOperator<T> {
  return createArrayOperator(
    (items) => {
      const seen = new Set<K>();
      const result: T[] = [];
      for (const item of items) {
        const k = key(item);
        if (seen.has(k)) continue;
        seen.add(k);
        result.push(item);
      }
      return result;
    },
    { debugName: 'distinctBy' },
  );
}
