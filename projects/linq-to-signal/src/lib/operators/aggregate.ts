import { createScalarOperator } from '../core/create-operator';
import type { ScalarOperatorOptions } from '../core/create-operator';
import type { ScalarOperator } from '../core/types';

/**
 * Folds the sequence into one value, starting from `seed`. Empty sequence -> `seed`.
 * Pass `options.equal` when the result is an object.
 *
 * The accumulator must return a new value and must not mutate `acc` or `seed`:
 * the seed is shared between recomputations, and a mutated `acc` returns the same
 * reference, so the result looks unchanged.
 * - Good: `(acc, x) => [...acc, x]`
 * - Bad: `(acc, x) => { acc.push(x); return acc; }`
 *
 * @category Aggregation
 * @linq Aggregate
 * @linqDiff Always takes a seed. The overloads without a seed or with a result selector are not
 * provided: chain `select`.
 * @linqDiff The accumulator also receives the index.
 *
 * @example
 * pipe(cart, aggregate(0, (total, line) => total + line.price * line.qty));
 */
export function aggregate<T, A>(
  seed: A,
  accumulator: (acc: A, item: T, index: number) => A,
  options?: ScalarOperatorOptions<A>,
): ScalarOperator<T, A> {
  return createScalarOperator((items) => items.reduce(accumulator, seed), {
    debugName: 'aggregate',
    ...options,
  });
}
