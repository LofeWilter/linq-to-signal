import { createArrayOperator } from '../core/create-operator';
import { shallowArrayEqual } from '../core/equality';
import type { ArrayOperator, Source } from '../core/types';

/**
 * Pairs elements by index; the result is as long as the shorter sequence. Reacts to both.
 * Without a selector it returns `[first, second]` tuples, compared element-wise, so a
 * recomputation that yields the same pairs does not notify downstream.
 *
 * @category Projection
 * @linq Zip
 * @linqDiff Without a selector the result is a `[first, second]` array, not a value tuple with
 * `.First` / `.Second`. Destructure it: `([name, score]) => ...`.
 * @linqDiff The selector also receives the index.
 * @linqDiff No three-sequence overload.
 *
 * @example
 * pipe(names, zip(scores, (name, score) => `${name}: ${score}`));
 */
export function zip<T, U>(other: Source<U>): ArrayOperator<T, readonly [T, U]>;
export function zip<T, U, R>(
  other: Source<U>,
  selector: (first: T, second: U, index: number) => R,
): ArrayOperator<T, R>;
export function zip<T, U, R>(
  other: Source<U>,
  selector?: (first: T, second: U, index: number) => R,
): ArrayOperator<T, R | readonly [T, U]> {
  if (selector) {
    return createArrayOperator<T, R>(
      (items) => {
        const others = other();
        const length = Math.min(items.length, others.length);
        return items.slice(0, length).map((item, i) => selector(item, others[i] as U, i));
      },
      { debugName: 'zip' },
    );
  }

  return createArrayOperator<T, readonly [T, U]>(
    (items) => {
      const others = other();
      const length = Math.min(items.length, others.length);
      return items.slice(0, length).map((item, i) => [item, others[i] as U] as const);
    },
    { equal: tuplesEqual, debugName: 'zip' },
  );
}

function tuplesEqual<T, U>(
  a: readonly (readonly [T, U])[],
  b: readonly (readonly [T, U])[],
): boolean {
  return shallowArrayEqual(a, b, (x, y) => Object.is(x[0], y[0]) && Object.is(x[1], y[1]));
}
