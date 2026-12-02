import { createArrayOperator, unwrap } from '../core/create-operator';
import type { ArrayOperator, ValueOrSignal } from '../core/types';

/**
 * Returns the last `count` elements. `count` may be a signal; negative and `NaN` count as `0`,
 * fractions are truncated. A count past the length returns everything.
 *
 * @category Partitioning
 * @linq TakeLast
 *
 * @example
 * pipe(messages, takeLast(50));
 */
export function takeLast<T>(count: ValueOrSignal<number>): ArrayOperator<T> {
  return createArrayOperator(
    (items) => {
      const n = normalizeCount(unwrap(count));
      return n === 0 ? [] : items.slice(-n); // slice(-0) would return everything
    },
    { debugName: 'takeLast' },
  );
}

/**
 * Returns everything except the last `count` elements. `count` may be a signal; negative and
 * `NaN` count as `0`, fractions are truncated. A count past the length returns `[]`.
 *
 * @category Partitioning
 * @linq SkipLast
 *
 * @example
 * pipe(rows, skipLast(1)); // drop a trailing totals row
 */
export function skipLast<T>(count: ValueOrSignal<number>): ArrayOperator<T> {
  return createArrayOperator(
    (items) => items.slice(0, Math.max(0, items.length - normalizeCount(unwrap(count)))),
    { debugName: 'skipLast' },
  );
}

/** Negative -> 0, fractional -> truncated, `NaN` -> 0. */
function normalizeCount(count: number): number {
  return Math.max(0, Math.trunc(count) || 0);
}
