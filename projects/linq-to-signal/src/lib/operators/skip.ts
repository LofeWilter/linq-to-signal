import { createArrayOperator, unwrap } from '../core/create-operator';
import type { ArrayOperator, ValueOrSignal } from '../core/types';

/**
 * Skips the first `count` elements. `count` may be a signal.
 *
 * @category Partitioning
 * @linq Skip
 *
 * @example
 * pipe(items, skip(computed(() => page() * pageSize)), take(pageSize));
 */
export function skip<T>(count: ValueOrSignal<number>): ArrayOperator<T> {
  return createArrayOperator((items) => items.slice(Math.max(0, unwrap(count))), {
    debugName: 'skip',
  });
}
