import { createScalarOperator } from '../core/create-operator';
import type { Predicate, ScalarOperator } from '../core/types';

/**
 * The only element (matching `predicate`, if given), or `defaultValue` when there is none.
 * Reading the result throws an `Error` when two or more elements match: "single" is an
 * assertion about the data. Stops at the second match.
 *
 * @category Elements
 * @linq SingleOrDefault
 * @linqDiff There is no overload that takes only a default value: pass `undefined` as the predicate,
 * for example `firstOrDefault(undefined, fallback)`.
 *
 * @example
 * const current = pipe(sessions, singleOrDefault((s) => s.active));
 */
export function singleOrDefault<T>(predicate?: Predicate<T>): ScalarOperator<T, T | undefined>;
export function singleOrDefault<T>(
  predicate: Predicate<T> | undefined,
  defaultValue: T,
): ScalarOperator<T, T>;
export function singleOrDefault<T>(
  predicate?: Predicate<T>,
  defaultValue?: T,
): ScalarOperator<T, T | undefined> {
  return createScalarOperator(
    (items) => {
      if (!predicate) {
        if (items.length > 1) throw new Error('singleOrDefault: more than one element');
        return items.length === 1 ? items[0] : defaultValue;
      }
      let found = false;
      let result: T | undefined;
      for (const [i, item] of items.entries()) {
        if (!predicate(item, i)) continue;
        if (found) throw new Error('singleOrDefault: more than one element matches');
        found = true;
        result = item;
      }
      return found ? result : defaultValue;
    },
    { debugName: 'singleOrDefault' },
  );
}
