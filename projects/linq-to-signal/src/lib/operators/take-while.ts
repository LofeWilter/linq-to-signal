import { createArrayOperator } from '../core/create-operator';
import type { ArrayOperator, Predicate } from '../core/types';
import { firstUnmatchingIndex } from '../core/utils';

/**
 * Returns elements from the start while `predicate` is true.
 *
 * @category Partitioning
 * @linq TakeWhile
 *
 * @example
 * pipe(log, takeWhile((e) => e.level !== 'error')); // everything before the first error
 */
export function takeWhile<T>(predicate: Predicate<T>): ArrayOperator<T> {
  return createArrayOperator((items) => items.slice(0, firstUnmatchingIndex(items, predicate)), {
    debugName: 'takeWhile',
  });
}
