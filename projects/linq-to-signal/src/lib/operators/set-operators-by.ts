import { createArrayOperator } from '../core/create-operator';
import type { ArrayOperator, KeySelector, Source } from '../core/types';

/**
 * Elements of the sequence, then of `other`, skipping elements whose key (SameValueZero)
 * was already seen; the first element for each key wins. `key` runs once per element of
 * both sequences. Reacts to both.
 *
 * @category Sets
 * @linq UnionBy
 *
 * @example
 * pipe(localUsers, unionBy(remoteUsers, (u) => u.id));
 */
export function unionBy<T, K>(other: Source<T>, key: KeySelector<T, K>): ArrayOperator<T> {
  return createArrayOperator(
    (items) => {
      const seen = new Set<K>();
      const result: T[] = [];
      for (const sequence of [items, other()]) {
        for (const item of sequence) {
          const k = key(item);
          if (seen.has(k)) continue;
          seen.add(k);
          result.push(item);
        }
      }
      return result;
    },
    { debugName: 'unionBy' },
  );
}

/**
 * Elements whose key (SameValueZero) is in `keys`, in source order and distinct by key:
 * the first element for each key wins. Takes a sequence of keys, not elements. `key` runs
 * once per element. Reacts to both.
 *
 * @category Sets
 * @linq IntersectBy
 *
 * @example
 * pipe(users, intersectBy(selectedIds, (u) => u.id));
 */
export function intersectBy<T, K>(keys: Source<K>, key: KeySelector<T, K>): ArrayOperator<T> {
  return createArrayOperator((items) => filterByKeys(items, keys(), key, true), {
    debugName: 'intersectBy',
  });
}

/**
 * Elements whose key (SameValueZero) is NOT in `keys`, in source order and distinct by key:
 * the first element for each key wins. Takes a sequence of keys, not elements. `key` runs
 * once per element. Reacts to both.
 *
 * @category Sets
 * @linq ExceptBy
 *
 * @example
 * pipe(users, exceptBy(hiddenIds, (u) => u.id));
 */
export function exceptBy<T, K>(keys: Source<K>, key: KeySelector<T, K>): ArrayOperator<T> {
  return createArrayOperator((items) => filterByKeys(items, keys(), key, false), {
    debugName: 'exceptBy',
  });
}

/** Keeps the first element per key whose membership in `keys` equals `inKeys`. */
function filterByKeys<T, K>(
  items: readonly T[],
  keys: readonly K[],
  key: KeySelector<T, K>,
  inKeys: boolean,
): T[] {
  const lookup = new Set(keys);
  const seen = new Set<K>();
  const result: T[] = [];
  for (const item of items) {
    const k = key(item);
    if (seen.has(k) || lookup.has(k) !== inKeys) continue;
    seen.add(k);
    result.push(item);
  }
  return result;
}
