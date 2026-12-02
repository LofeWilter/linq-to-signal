import { defaultCompare } from '../core/comparer';
import { createScalarOperator } from '../core/create-operator';
import type { Comparer, KeySelector, ScalarOperator } from '../core/types';

/**
 * Element with the smallest key. Empty sequence -> `undefined`. Elements whose key is
 * `null` or `undefined` are skipped; on ties the first element wins. Keys compare with
 * `compare` (default `defaultCompare`).
 *
 * @category Aggregation
 * @linq MinBy
 * @linqDiff Strings compare culture-aware with the runtime's default locale (`Intl.Collator`; in a
 * browser, the user's language). .NET uses `CultureInfo.CurrentCulture`. Pass a `compare` for
 * ordinal order.
 * @linqDiff Values of different types (a number and a string) are compared with `<` / `>` instead
 * of throwing.
 *
 * @example
 * const youngest = pipe(users, minBy((u) => u.age));
 */
export function minBy<T, K>(
  key: KeySelector<T, K>,
  compare?: Comparer<K>,
): ScalarOperator<T, T | undefined> {
  return extremumBy('minBy', key, compare);
}

/**
 * Element with the largest key. Empty sequence -> `undefined`. Elements whose key is
 * `null` or `undefined` are skipped; on ties the first element wins. Keys compare with
 * `compare` (default `defaultCompare`).
 *
 * @category Aggregation
 * @linq MaxBy
 * @linqDiff Strings compare culture-aware with the runtime's default locale (`Intl.Collator`; in a
 * browser, the user's language). .NET uses `CultureInfo.CurrentCulture`. Pass a `compare` for
 * ordinal order.
 * @linqDiff Values of different types (a number and a string) are compared with `<` / `>` instead
 * of throwing.
 *
 * @example
 * const latest = pipe(posts, maxBy((p) => p.publishedAt));
 */
export function maxBy<T, K>(
  key: KeySelector<T, K>,
  compare?: Comparer<K>,
): ScalarOperator<T, T | undefined> {
  return extremumBy('maxBy', key, compare);
}

// Hot paths: one loop per operator, so each `compare` call site sees one function (usually
// `defaultCompare`) and the engine can inline it. `best` is replaced only on a strict
// improvement, so the first element wins on ties, and it is allocated once, not per element.

function extremumBy<T, K>(
  debugName: 'minBy' | 'maxBy',
  key: KeySelector<T, K>,
  compare: Comparer<K> = defaultCompare,
): ScalarOperator<T, T | undefined> {
  return createScalarOperator(
    debugName === 'minBy'
      ? (items) => minByOf(items, key, compare)
      : (items) => maxByOf(items, key, compare),
    { debugName },
  );
}

function minByOf<T, K>(
  items: readonly T[],
  key: KeySelector<T, K>,
  compare: Comparer<K>,
): T | undefined {
  let best: { item: T; key: K } | undefined;
  for (const item of items) {
    const k = key(item);
    if (k === null || k === undefined) continue;
    if (best === undefined) best = { item, key: k };
    else if (compare(k, best.key) < 0) {
      best.item = item;
      best.key = k;
    }
  }
  return best?.item;
}

function maxByOf<T, K>(
  items: readonly T[],
  key: KeySelector<T, K>,
  compare: Comparer<K>,
): T | undefined {
  let best: { item: T; key: K } | undefined;
  for (const item of items) {
    const k = key(item);
    if (k === null || k === undefined) continue;
    if (best === undefined) best = { item, key: k };
    else if (compare(k, best.key) > 0) {
      best.item = item;
      best.key = k;
    }
  }
  return best?.item;
}
