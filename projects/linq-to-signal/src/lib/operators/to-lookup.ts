import { createScalarOperator } from '../core/create-operator';
import { mapEqual, shallowArrayEqual } from '../core/equality';
import type { KeySelector, Lookup, ScalarOperator } from '../core/types';
import { groupIntoMap } from '../core/utils';

const EMPTY: readonly never[] = Object.freeze([]);

/** A `Map` whose `get` returns a shared frozen `[]` for a missing key. */
class LookupMap<K, T> extends Map<K, readonly T[]> implements Lookup<K, T> {
  override get(key: K): readonly T[] {
    return super.get(key) ?? EMPTY;
  }
}

/**
 * A `Lookup` (read-only `Map`) from key (SameValueZero) to the elements with that key: the same
 * grouping as `groupBy` (keys in first-occurrence order, items in source order), for keyed
 * access. As with .NET's `ILookup`, `.get()` on a missing key returns an empty array; use
 * `.has()` to test for a key. Empty -> empty lookup. `key` runs once per element. A
 * recomputation that yields the same keys in the same order, each with the same items, does
 * not notify downstream.
 *
 * @category Conversion
 * @linq ToLookup
 * @linqDiff Returns a `Lookup<K, T>`: a read-only `Map` whose `get(key)` returns `[]` for a missing
 * key, like the `ILookup` indexer. Use `has(key)` for `Contains(key)`.
 * @linqDiff No element-selector overload.
 *
 * @example
 * const tasksByStatus = pipe(tasks, toLookup((t) => t.status)); // tasksByStatus().get('open')
 */
export function toLookup<T, K>(key: KeySelector<T, K>): ScalarOperator<T, Lookup<K, T>> {
  return createScalarOperator<T, Lookup<K, T>>((items) => new LookupMap(groupIntoMap(items, key)), {
    equal: (a, b) => mapEqual(a, b, (x, y) => shallowArrayEqual(x, y)),
    debugName: 'toLookup',
  });
}
