import { createScalarOperator } from '../core/create-operator';
import type { ScalarOperator, Selector } from '../core/types';
import { totalOf } from '../core/utils';
import type { NullableNumber } from '../core/utils';

/**
 * Sum of the elements (or of `selector` results). `null` / `undefined` are skipped, like
 * .NET's `Nullable<T>` overloads. Empty sequence -> `0`. Throws a `TypeError` on any other
 * non-number value. No overflow check (JavaScript numbers are doubles).
 *
 * @category Aggregation
 * @linq Sum
 * @linqDiff No overflow check: JavaScript numbers are doubles. .NET throws `OverflowException` for
 * `int`, `long` and `decimal`.
 *
 * @example
 * const total = pipe(cart, sum((line) => line.price * line.qty));
 */
export function sum(): ScalarOperator<NullableNumber, number>;
export function sum<T>(selector: Selector<T, NullableNumber>): ScalarOperator<T, number>;
export function sum(selector?: Selector<unknown, NullableNumber>): ScalarOperator<unknown, number> {
  return createScalarOperator((items) => totalOf(items, 'sum', selector).total, {
    debugName: 'sum',
  });
}
