import { createScalarOperator } from '../core/create-operator';
import { mapEqual } from '../core/equality';
import type { KeySelector, ScalarOperator, Selector } from '../core/types';

/**
 * A `Map` from `key(item)` to the element, or to `value(item, index)`, in source order.
 * Reading the result throws an `Error` on a duplicate key (SameValueZero), since a silent
 * last-wins would lose data. Empty -> empty map. `key` runs once per element. The map is
 * shared by every reader, so it is typed `ReadonlyMap`. A recomputation that yields the same
 * entries in the same order does not notify downstream.
 *
 * @category Conversion
 * @linq ToDictionary
 * @linqDiff Returns a `ReadonlyMap` that keeps insertion order. The order of a .NET `Dictionary` is
 * not guaranteed.
 * @linqDiff `null` / `undefined` keys work. .NET throws `ArgumentNullException`.
 *
 * @example
 * const usersById = pipe(users, toMap((u) => u.id)); // usersById().get(order.userId)
 */
export function toMap<T, K>(key: KeySelector<T, K>): ScalarOperator<T, ReadonlyMap<K, T>>;
export function toMap<T, K, V>(
  key: KeySelector<T, K>,
  value: Selector<T, V>,
): ScalarOperator<T, ReadonlyMap<K, V>>;
export function toMap<T, K, V>(
  key: KeySelector<T, K>,
  value?: Selector<T, V>,
): ScalarOperator<T, ReadonlyMap<K, T | V>> {
  return createScalarOperator(
    (items) => {
      const map = new Map<K, T | V>();
      for (const [i, item] of items.entries()) {
        const k = key(item);
        if (map.has(k)) throw new Error(`toMap: duplicate key ${String(k)}`);
        map.set(k, value ? value(item, i) : item);
      }
      return map;
    },
    { equal: mapEqual, debugName: 'toMap' },
  );
}
