import { createScalarOperator } from '../core/create-operator';
import { sameValueZero, shallowArrayEqual } from '../core/equality';
import type { EqualityComparer, ScalarOperator, Source } from '../core/types';

/**
 * `true` when both sequences have the same length and pairwise-equal elements in the same
 * order. Reacts to both. Default equality is SameValueZero (`NaN` equals `NaN`, `0` equals
 * `-0`), like `contains` and the set operators.
 *
 * @category Equality
 * @linq SequenceEqual
 *
 * @example
 * const unchanged = pipe(draft, sequenceEqual(saved));
 */
export function sequenceEqual<T>(
  other: Source<T>,
  equals: EqualityComparer<T> = sameValueZero,
): ScalarOperator<T, boolean> {
  return createScalarOperator((items) => shallowArrayEqual(items, other(), equals), {
    debugName: 'sequenceEqual',
  });
}
