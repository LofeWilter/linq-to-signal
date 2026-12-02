import { createArrayOperator, unwrap } from '../core/create-operator';
import { shallowArrayEqual } from '../core/equality';
import type { ArrayOperator, ValueOrSignal } from '../core/types';

/**
 * Splits the sequence into arrays of `size` elements, in order; the last chunk may be shorter.
 * Empty -> `[]`. `size` may be a signal and must be an integer `>= 1`, otherwise reading the
 * result throws a `RangeError`. Chunks are compared element-wise, so a recomputation that
 * yields the same chunks does not notify downstream.
 *
 * @category Partitioning
 * @linq Chunk
 *
 * @example
 * const rows = pipe(products, chunk(columns)); // grid rows
 */
export function chunk<T>(size: ValueOrSignal<number>): ArrayOperator<T, readonly T[]> {
  return createArrayOperator(
    (items) => {
      const n = unwrap(size);
      if (!Number.isInteger(n) || n < 1) {
        throw new RangeError(`chunk: size must be an integer >= 1, got ${n}`);
      }
      const chunks: (readonly T[])[] = [];
      for (let i = 0; i < items.length; i += n) chunks.push(items.slice(i, i + n));
      return chunks;
    },
    { equal: chunksEqual, debugName: 'chunk' },
  );
}

function chunksEqual<T>(a: readonly (readonly T[])[], b: readonly (readonly T[])[]): boolean {
  return shallowArrayEqual(a, b, (x, y) => shallowArrayEqual(x, y));
}
