import { createScalarOperator } from '../core/create-operator';
import type { ScalarOperator, Selector } from '../core/types';
import { totalOf } from '../core/utils';
import type { NullableNumber } from '../core/utils';

/**
 * Arithmetic mean of the elements (or of `selector` results). `null` / `undefined` are skipped
 * and not counted, like .NET's `Nullable<T>` overloads. No values -> `undefined`. Throws a
 * `TypeError` on any other non-number value.
 *
 * @category Aggregation
 * @linq Average
 *
 * @example
 * const rating = pipe(reviews, average((r) => r.stars)); // undefined while empty
 */
export function average(): ScalarOperator<NullableNumber, number | undefined>;
export function average<T>(
  selector: Selector<T, NullableNumber>,
): ScalarOperator<T, number | undefined>;
export function average(
  selector?: Selector<unknown, NullableNumber>,
): ScalarOperator<unknown, number | undefined> {
  return createScalarOperator(
    (items) => {
      const { total, count } = totalOf(items, 'average', selector);
      return count === 0 ? undefined : total / count;
    },
    { debugName: 'average' },
  );
}
