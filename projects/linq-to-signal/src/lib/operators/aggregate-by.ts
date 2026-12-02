import { createArrayOperator } from '../core/create-operator';
import { shallowArrayEqual } from '../core/equality';
import type { ArrayOperator, KeySelector, KeyValue } from '../core/types';

/**
 * Folds the elements of each key (SameValueZero) into one value, in one pass: like `groupBy`
 * followed by `aggregate` per group. One entry per key, in order of first occurrence.
 * Empty -> `[]`. `key` runs once per element.
 *
 * Each key starts from `seedSelector(key)`, a factory called once per key on every run, so
 * no seed object is shared between keys or recomputations. As with `aggregate`, the
 * accumulator should return a new value instead of mutating `acc`. Entries are compared by
 * key and by value (`options.equal`, default `Object.is`), so pass `options.equal` when the
 * value is an object.
 *
 * @category Grouping
 * @linq AggregateBy
 * @linqDiff The result elements are `{ key, value }`, the camelCase shape of `KeyValuePair` (`.Key`
 * / `.Value`).
 * @linqDiff Keys keep their order of first occurrence. .NET does not document an order.
 * @linqDiff `null` / `undefined` keys work. .NET stores the results in a `Dictionary`, which
 * rejects `null` keys.
 * @linqDiff Only takes a seed **factory** (`seedSelector`). .NET also has an overload that takes a
 * seed value.
 *
 * @example
 * pipe(orders, aggregateBy((o) => o.customerId, () => 0, (sum, o) => sum + o.amount));
 */
export function aggregateBy<T, K, A>(
  key: KeySelector<T, K>,
  seedSelector: (key: K) => A,
  accumulator: (acc: A, item: T) => A,
  options?: { readonly equal?: (a: A, b: A) => boolean },
): ArrayOperator<T, KeyValue<K, A>> {
  const valueEqual = options?.equal ?? Object.is;
  return createArrayOperator(
    (items) => {
      // Boxed, so an accumulated value that is `undefined` is not mistaken for a missing key.
      const values = new Map<K, { value: A }>();
      for (const item of items) {
        const k = key(item);
        const box = values.get(k);
        if (box) box.value = accumulator(box.value, item);
        else values.set(k, { value: accumulator(seedSelector(k), item) });
      }
      return [...values].map(([k, { value }]) => ({ key: k, value }));
    },
    {
      equal: (a, b) =>
        shallowArrayEqual(a, b, (x, y) => Object.is(x.key, y.key) && valueEqual(x.value, y.value)),
      debugName: 'aggregateBy',
    },
  );
}
