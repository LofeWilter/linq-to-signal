import { createScalarOperator } from '../core/create-operator';
import type { Predicate, ScalarOperator } from '../core/types';

/**
 * Last element (matching `predicate`, if given), or `defaultValue`.
 *
 * @category Elements
 * @linq LastOrDefault
 * @linqDiff There is no overload that takes only a default value: pass `undefined` as the predicate,
 * for example `firstOrDefault(undefined, fallback)`.
 *
 * @example
 * const lastSaved = pipe(revisions, lastOrDefault((r) => r.saved));
 */
export function lastOrDefault<T>(predicate?: Predicate<T>): ScalarOperator<T, T | undefined>;
export function lastOrDefault<T>(
  predicate: Predicate<T> | undefined,
  defaultValue: T,
): ScalarOperator<T, T>;
export function lastOrDefault<T>(
  predicate?: Predicate<T>,
  defaultValue?: T,
): ScalarOperator<T, T | undefined> {
  return createScalarOperator(
    (items) => {
      if (!predicate) return items.length > 0 ? items.at(-1) : defaultValue;
      const index = items.findLastIndex(predicate);
      return index === -1 ? defaultValue : items[index];
    },
    { debugName: 'lastOrDefault' },
  );
}
