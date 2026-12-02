import { createArrayOperator } from '../core/create-operator';
import type { ArrayOperator, KeySelector, Source } from '../core/types';
import { joinLookup } from '../core/utils';

/**
 * Left outer join on equal keys (SameValueZero; `null` / `undefined` keys never match, as in
 * .NET). Like `join`, but an outer element without a match gives one result with `inner` =
 * `undefined`. Result order: outer order, then inner order for each outer element. Reacts to
 * both; each key selector runs once per element. `undefined` means "no match", so it is
 * ambiguous if `inner` itself contains `undefined`.
 *
 * @category Joins
 * @linq LeftJoin
 * @linqDiff The missing side is `undefined`. For reference types that is .NET's `null`; for value
 * types .NET would pass `default(T)` (`0`, `false`). It is ambiguous if a sequence itself contains
 * `undefined`.
 *
 * @example
 * pipe(orders, leftJoin(customers, (o) => o.customerId, (c) => c.id, (o, c) => c?.name ?? '(deleted)'));
 */
export function leftJoin<T, I, K, R>(
  inner: Source<I>,
  outerKey: KeySelector<T, K>,
  innerKey: KeySelector<I, K>,
  resultSelector: (outer: T, inner: I | undefined) => R,
): ArrayOperator<T, R> {
  return createArrayOperator(
    (items) => {
      const lookup = joinLookup(inner(), innerKey);
      const result: R[] = [];
      for (const item of items) {
        const matches = lookup.get(outerKey(item));
        if (!matches) result.push(resultSelector(item, undefined));
        else for (const match of matches) result.push(resultSelector(item, match));
      }
      return result;
    },
    { debugName: 'leftJoin' },
  );
}

/**
 * Right outer join on equal keys (SameValueZero; `null` / `undefined` keys never match, as in
 * .NET). Every inner element appears; one without a matching outer element gives one result
 * with `outer` = `undefined`. Result order: inner order, then outer order for each inner
 * element. Reacts to both; each key selector runs once per element. `undefined` means "no
 * match", so it is ambiguous if the source itself contains `undefined`.
 *
 * @category Joins
 * @linq RightJoin
 * @linqDiff The missing side is `undefined`. For reference types that is .NET's `null`; for value
 * types .NET would pass `default(T)` (`0`, `false`). It is ambiguous if a sequence itself contains
 * `undefined`.
 *
 * @example
 * pipe(orders, rightJoin(customers, (o) => o.customerId, (c) => c.id, (o, c) => [c.name, o?.id]));
 */
export function rightJoin<T, I, K, R>(
  inner: Source<I>,
  outerKey: KeySelector<T, K>,
  innerKey: KeySelector<I, K>,
  resultSelector: (outer: T | undefined, inner: I) => R,
): ArrayOperator<T, R> {
  return createArrayOperator(
    (items) => {
      const lookup = joinLookup(items, outerKey);
      const result: R[] = [];
      for (const innerItem of inner()) {
        const matches = lookup.get(innerKey(innerItem));
        if (!matches) result.push(resultSelector(undefined, innerItem));
        else for (const match of matches) result.push(resultSelector(match, innerItem));
      }
      return result;
    },
    { debugName: 'rightJoin' },
  );
}
