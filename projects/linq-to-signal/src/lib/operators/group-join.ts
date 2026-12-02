import { createArrayOperator } from '../core/create-operator';
import type { ArrayOperator, KeySelector, Source } from '../core/types';
import { joinLookup } from '../core/utils';

/** Passed to `resultSelector` for outer elements without matches, so the argument is stable. */
const EMPTY: readonly never[] = Object.freeze([]);

/**
 * One result per outer element, in outer order, with all inner elements whose key matches
 * (SameValueZero), in inner order. Outer elements without matches get an empty array.
 * `null` / `undefined` keys never match, as in .NET.
 * Reacts to both. Each key selector runs once per element.
 *
 * Returning new objects from `resultSelector` defeats equality: everything downstream
 * recomputes. Return primitives or existing references when you can.
 *
 * @category Joins
 * @linq GroupJoin
 *
 * @example
 * pipe(customers, groupJoin(orders, (c) => c.id, (o) => o.customerId, (c, os) => os.length));
 */
export function groupJoin<T, I, K, R>(
  inner: Source<I>,
  outerKey: KeySelector<T, K>,
  innerKey: KeySelector<I, K>,
  resultSelector: (outer: T, inners: readonly I[]) => R,
): ArrayOperator<T, R> {
  return createArrayOperator(
    (items) => {
      const lookup = joinLookup(inner(), innerKey);
      return items.map((item) => resultSelector(item, lookup.get(outerKey(item)) ?? EMPTY));
    },
    { debugName: 'groupJoin' },
  );
}
