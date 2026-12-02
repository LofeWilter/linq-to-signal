import { createScalarOperator } from '../core/create-operator';
import type { Predicate, ScalarOperator } from '../core/types';

/**
 * First element (matching `predicate`, if given), or `defaultValue`.
 *
 * @category Elements
 * @linq FirstOrDefault
 * @linqDiff There is no overload that takes only a default value: pass `undefined` as the predicate,
 * for example `firstOrDefault(undefined, fallback)`.
 *
 * @example
 * const firstError = pipe(results, firstOrDefault((r) => r.error !== undefined));
 */
export function firstOrDefault<T>(predicate?: Predicate<T>): ScalarOperator<T, T | undefined>;
export function firstOrDefault<T>(
  predicate: Predicate<T> | undefined,
  defaultValue: T,
): ScalarOperator<T, T>;
export function firstOrDefault<T>(
  predicate?: Predicate<T>,
  defaultValue?: T,
): ScalarOperator<T, T | undefined> {
  return createScalarOperator(
    (items) => {
      if (!predicate) return items.length > 0 ? items[0] : defaultValue;
      const index = items.findIndex(predicate);
      return index === -1 ? defaultValue : items[index];
    },
    { debugName: 'firstOrDefault' },
  );
}
