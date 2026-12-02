import { createScalarOperator } from '../core/create-operator';
import { setEqual } from '../core/equality';
import type { KeySelector, ScalarOperator } from '../core/types';

/**
 * A `Set` of the elements, or of `key(item)` when a key is given (handy for `has(id)` checks
 * in templates). Duplicates collapse (SameValueZero). Empty -> empty set. `key` runs once per
 * element. A recomputation that yields the same members, in any order, does not notify
 * downstream.
 *
 * @category Conversion
 * @linq ToHashSet
 * @linqDiff Has an extra overload with a key selector (`toSet((u) => u.id)`). .NET's `ToHashSet`
 * does not.
 * @linqDiff The `Set` keeps insertion order. `HashSet<T>` has no defined order.
 *
 * @example
 * const selectedIds = pipe(selected, toSet((u) => u.id)); // selectedIds().has(user.id)
 */
export function toSet<T>(): ScalarOperator<T, ReadonlySet<T>>;
export function toSet<T, K>(key: KeySelector<T, K>): ScalarOperator<T, ReadonlySet<K>>;
export function toSet<T, K>(key?: KeySelector<T, K>): ScalarOperator<T, ReadonlySet<T | K>> {
  return createScalarOperator<T, ReadonlySet<T | K>>(
    (items) => (key ? new Set(items.map((item) => key(item))) : new Set(items)),
    { equal: setEqual, debugName: 'toSet' },
  );
}
