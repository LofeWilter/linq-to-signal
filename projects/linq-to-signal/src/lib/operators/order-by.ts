import { asc, desc } from '../core/comparer';
import type { ArrayOperator, Comparer, KeySelector } from '../core/types';
import { sortBy } from './sort-by';

/**
 * Stable ascending sort by `key`. Never mutates the source.
 * Shorthand for `sortBy(asc(key, compare))`.
 *
 * @category Ordering
 * @linq OrderBy
 * @linqDiff Strings compare culture-aware with the runtime's default locale (`Intl.Collator`; in a
 * browser, the user's language). .NET uses `CultureInfo.CurrentCulture`. Pass a `compare` for
 * ordinal order.
 * @linqDiff Values of different types (a number and a string) are compared with `<` / `>` instead
 * of throwing.
 *
 * @example
 * pipe(users, orderBy((u) => u.lastName));
 */
export function orderBy<T, K>(key: KeySelector<T, K>, compare?: Comparer<K>): ArrayOperator<T> {
  return sortBy(asc(key, compare));
}

/**
 * Stable descending sort by `key`. Never mutates the source.
 * Shorthand for `sortBy(desc(key, compare))`.
 *
 * @category Ordering
 * @linq OrderByDescending
 * @linqDiff Strings compare culture-aware with the runtime's default locale (`Intl.Collator`; in a
 * browser, the user's language). .NET uses `CultureInfo.CurrentCulture`. Pass a `compare` for
 * ordinal order.
 * @linqDiff Values of different types (a number and a string) are compared with `<` / `>` instead
 * of throwing.
 *
 * @example
 * pipe(posts, orderByDescending((p) => p.publishedAt));
 */
export function orderByDescending<T, K>(
  key: KeySelector<T, K>,
  compare?: Comparer<K>,
): ArrayOperator<T> {
  return sortBy(desc(key, compare));
}
