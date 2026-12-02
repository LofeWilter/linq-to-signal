import type { ScalarOperator, Selector } from '../core/types';
import { extremum } from '../core/utils';
import type { NullableNumber } from '../core/utils';

/**
 * Smallest element (or `selector` result). `null` / `undefined` are skipped; no values ->
 * `undefined`; any `NaN` -> `NaN` (as in .NET). Throws a `TypeError` on any other non-number value.
 *
 * @category Aggregation
 * @linq Min
 * @linqDiff Numbers only. .NET's generic `Min` / `Max` also work on any `IComparable` (strings,
 * dates): use `minBy` / `maxBy` for those.
 *
 * @example
 * const cheapest = pipe(products, min((p) => p.price));
 */
export function min(): ScalarOperator<NullableNumber, number | undefined>;
export function min<T>(
  selector: Selector<T, NullableNumber>,
): ScalarOperator<T, number | undefined>;
export function min(
  selector?: Selector<unknown, NullableNumber>,
): ScalarOperator<unknown, number | undefined> {
  return extremum('min', selector);
}
