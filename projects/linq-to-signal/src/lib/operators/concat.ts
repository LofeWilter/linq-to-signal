import { createArrayOperator } from '../core/create-operator';
import type { ArrayOperator, Source } from '../core/types';

/**
 * Appends `other` to the end of the sequence. Keeps duplicates. Reacts to both.
 *
 * @category Concatenation
 * @linq Concat
 *
 * @example
 * pipe(pinned, concat(recent));
 */
export function concat<T>(other: Source<T>): ArrayOperator<T> {
  return createArrayOperator((items) => [...items, ...other()], { debugName: 'concat' });
}
