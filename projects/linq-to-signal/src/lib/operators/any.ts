import { createScalarOperator } from '../core/create-operator';
import type { Predicate, ScalarOperator } from '../core/types';

/**
 * `true` if the sequence has any element (matching `predicate`, if given).
 *
 * @category Quantifiers
 * @linq Any
 *
 * @example
 * const hasErrors = pipe(fields, any((f) => f.invalid));
 */
export function any<T>(predicate?: Predicate<T>): ScalarOperator<T, boolean> {
  return createScalarOperator((items) => (predicate ? items.some(predicate) : items.length > 0), {
    debugName: 'any',
  });
}
