import { createArrayOperator } from '../core/create-operator';
import type { ArrayOperator, Predicate } from '../core/types';
import { firstUnmatchingIndex } from '../core/utils';

/**
 * Skips elements from the start while `predicate` is true, then returns the rest.
 *
 * @category Partitioning
 * @linq SkipWhile
 *
 * @example
 * pipe(lines, skipWhile((l) => l.startsWith('#'))); // drop the leading comments
 */
export function skipWhile<T>(predicate: Predicate<T>): ArrayOperator<T> {
  return createArrayOperator((items) => items.slice(firstUnmatchingIndex(items, predicate)), {
    debugName: 'skipWhile',
  });
}
