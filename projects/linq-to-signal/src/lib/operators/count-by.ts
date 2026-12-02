import { createArrayOperator } from '../core/create-operator';
import { shallowArrayEqual } from '../core/equality';
import type { ArrayOperator, KeySelector, KeyValue } from '../core/types';

/**
 * Number of elements per key (SameValueZero) as `{ key, value }` (like .NET's `KeyValuePair`),
 * one entry per key in order of first occurrence.
 * Returns an array, so it chains (`orderByDescending`, `take`, ...). Empty -> `[]`. `key` runs
 * once per element. A recomputation that yields the same counts does not notify downstream.
 *
 * @category Grouping
 * @linq CountBy
 * @linqDiff The result elements are `{ key, value }`, the camelCase shape of `KeyValuePair` (`.Key`
 * / `.Value`).
 * @linqDiff Keys keep their order of first occurrence. .NET does not document an order.
 * @linqDiff `null` / `undefined` keys work. .NET stores the results in a `Dictionary`, which
 * rejects `null` keys.
 *
 * @example
 * pipe(tasks, countBy((t) => t.status)); // [{ key: 'open', value: 3 }, ...]
 */
export function countBy<T, K>(key: KeySelector<T, K>): ArrayOperator<T, KeyValue<K, number>> {
  return createArrayOperator(
    (items) => {
      const counts = new Map<K, number>();
      for (const item of items) {
        const k = key(item);
        counts.set(k, (counts.get(k) ?? 0) + 1);
      }
      return [...counts].map(([k, count]) => ({ key: k, value: count }));
    },
    { equal: keyCountsEqual, debugName: 'countBy' },
  );
}

function keyCountsEqual<K>(
  a: readonly KeyValue<K, number>[],
  b: readonly KeyValue<K, number>[],
): boolean {
  return shallowArrayEqual(a, b, (x, y) => Object.is(x.key, y.key) && x.value === y.value);
}
