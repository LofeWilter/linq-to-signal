import { createScalarOperator } from '../core/create-operator';
import type { EqualityComparer, ScalarOperator } from '../core/types';

/**
 * `true` if the sequence contains `value`.
 *
 * Default equality is SameValueZero (like `Array.prototype.includes` and `Set`),
 * so `NaN` is found and `0` equals `-0`.
 *
 * @category Quantifiers
 * @linq Contains
 *
 * @example
 * const isPicked = pipe(pickedIds, contains(id));
 */
export function contains<T>(value: T, equals?: EqualityComparer<T>): ScalarOperator<T, boolean> {
  return createScalarOperator(
    (items) => (equals ? items.some((item) => equals(item, value)) : items.includes(value)),
    { debugName: 'contains' },
  );
}
