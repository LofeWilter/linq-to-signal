import { createArrayOperator, unwrap } from '../core/create-operator';
import type { ArrayOperator, ValueOrSignal } from '../core/types';

/**
 * Returns the first `count` elements. `count` may be a signal.
 *
 * @category Partitioning
 * @linq Take
 *
 * @example
 * pipe(items, take(pageSize));
 */
export function take<T>(count: ValueOrSignal<number>): ArrayOperator<T> {
  return createArrayOperator((items) => items.slice(0, Math.max(0, unwrap(count))), {
    debugName: 'take',
  });
}
