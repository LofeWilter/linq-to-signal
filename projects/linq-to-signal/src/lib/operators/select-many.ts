import { createArrayOperator } from '../core/create-operator';
import type { ArrayOperator, Selector } from '../core/types';

/**
 * Projects every element to an iterable (array, `Set`, generator...) and flattens the
 * result one level.
 *
 * Strings are iterable too: `selectMany((u) => u.name)` yields single characters.
 *
 * @category Projection
 * @linq SelectMany
 * @linqDiff No result-selector overload. Chain `select` instead.
 *
 * @example
 * pipe(orders, selectMany((o) => o.lines));
 */
export function selectMany<T, R>(selector: Selector<T, Iterable<R>>): ArrayOperator<T, R> {
  return createArrayOperator(
    (items) => {
      const result: R[] = [];
      for (const [i, item] of items.entries()) {
        for (const inner of selector(item, i)) result.push(inner);
      }
      return result;
    },
    { debugName: 'selectMany' },
  );
}
