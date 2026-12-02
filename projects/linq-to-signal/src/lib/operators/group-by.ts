import { createArrayOperator } from '../core/create-operator';
import { shallowArrayEqual } from '../core/equality';
import type { ArrayOperator, Grouping, KeySelector } from '../core/types';
import { groupIntoMap } from '../core/utils';

/**
 * Groups elements by `key` (SameValueZero). Groups appear in order of first occurrence,
 * items keep source order. Each group is iterable, like .NET's `IGrouping`, and also exposes
 * its items as `items`. A recomputation that yields the same groups does not notify
 * downstream.
 *
 * @category Grouping
 * @linq GroupBy
 * @linqDiff Each group is iterable and has a `key`, like `IGrouping<K, T>`. It also exposes its
 * items as `items`.
 * @linqDiff No element-selector or result-selector overloads. Chain `select` instead.
 *
 * @example
 * pipe(tasks, groupBy((t) => t.status));
 */
export function groupBy<T, K>(key: KeySelector<T, K>): ArrayOperator<T, Grouping<K, T>> {
  return createArrayOperator(
    (items) => [...groupIntoMap(items, key)].map(([k, groupItems]) => new Group(k, groupItems)),
    { equal: groupingsEqual, debugName: 'groupBy' },
  );
}

class Group<K, T> implements Grouping<K, T> {
  constructor(
    readonly key: K,
    readonly items: readonly T[],
  ) {}

  [Symbol.iterator](): Iterator<T> {
    return this.items[Symbol.iterator]();
  }
}

function groupingsEqual<K, T>(a: readonly Grouping<K, T>[], b: readonly Grouping<K, T>[]): boolean {
  return shallowArrayEqual(
    a,
    b,
    (x, y) => Object.is(x.key, y.key) && shallowArrayEqual(x.items, y.items),
  );
}
