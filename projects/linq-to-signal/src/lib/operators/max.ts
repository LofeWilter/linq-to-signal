import type { ScalarOperator, Selector } from '../core/types';
import { extremum } from '../core/utils';
import type { NullableNumber } from '../core/utils';

/**
 * Largest element (or `selector` result). `null` / `undefined` are skipped; no values ->
 * `undefined`; `NaN` is ignored unless every value is `NaN` (as in .NET). Throws a `TypeError` on any other non-number value.
 *
 * @category Aggregation
 * @linq Max
 * @linqDiff Numbers only. .NET's generic `Min` / `Max` also work on any `IComparable` (strings,
 * dates): use `minBy` / `maxBy` for those.
 *
 * @example
 * const highest = pipe(bids, max((b) => b.amount));
 */
export function max(): ScalarOperator<NullableNumber, number | undefined>;
export function max<T>(
  selector: Selector<T, NullableNumber>,
): ScalarOperator<T, number | undefined>;
export function max(
  selector?: Selector<unknown, NullableNumber>,
): ScalarOperator<unknown, number | undefined> {
  return extremum('max', selector);
}
