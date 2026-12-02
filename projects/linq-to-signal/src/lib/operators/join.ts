import { createArrayOperator } from '../core/create-operator';
import type { ArrayOperator, KeySelector, Source } from '../core/types';
import { joinLookup } from '../core/utils';

/**
 * Inner join on equal keys (SameValueZero). Outer elements without a match are dropped.
 * `null` / `undefined` keys never match, as in .NET.
 * Result order: outer order, then inner order for each outer element. Reacts to both.
 * Hash join: O(n + m), each key selector runs once per element.
 *
 * @category Joins
 * @linq Join
 *
 * @example
 * pipe(orders, join(customers, (o) => o.customerId, (c) => c.id, (o, c) => ({ ...o, customer: c.name })));
 */
export function join<T, I, K, R>(
  inner: Source<I>,
  outerKey: KeySelector<T, K>,
  innerKey: KeySelector<I, K>,
  resultSelector: (outer: T, inner: I) => R,
): ArrayOperator<T, R> {
  return createArrayOperator(
    (items) => {
      const lookup = joinLookup(inner(), innerKey);
      const result: R[] = [];
      for (const item of items) {
        const matches = lookup.get(outerKey(item));
        if (!matches) continue;
        for (const match of matches) result.push(resultSelector(item, match));
      }
      return result;
    },
    { debugName: 'join' },
  );
}
