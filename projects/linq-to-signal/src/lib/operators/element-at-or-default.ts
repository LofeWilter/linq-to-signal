import { createScalarOperator, unwrap } from '../core/create-operator';
import type { ScalarOperator, ValueOrSignal } from '../core/types';

/**
 * Element at `index`, or `defaultValue` when out of range. `index` may be a signal. As in .NET,
 * a negative index is out of range. An element that is itself `undefined` or `null`
 * is returned as is.
 *
 * @category Elements
 * @linq ElementAtOrDefault
 * @linqDiff Takes an optional default value. .NET has no such overload.
 * @linqDiff Fractional indexes are truncated and `NaN` means `0`. There is no `^1` (from the end)
 * form: use `lastOrDefault` or `takeLast`.
 *
 * @example
 * const selected = pipe(items, elementAtOrDefault(selectedIndex));
 */
export function elementAtOrDefault<T>(
  index: ValueOrSignal<number>,
): ScalarOperator<T, T | undefined>;
export function elementAtOrDefault<T>(
  index: ValueOrSignal<number>,
  defaultValue: T,
): ScalarOperator<T, T>;
export function elementAtOrDefault<T>(
  index: ValueOrSignal<number>,
  defaultValue?: T,
): ScalarOperator<T, T | undefined> {
  return createScalarOperator(
    (items) => {
      const i = Math.trunc(unwrap(index)) || 0;
      return i >= 0 && i < items.length ? items[i] : defaultValue;
    },
    { debugName: 'elementAtOrDefault' },
  );
}
