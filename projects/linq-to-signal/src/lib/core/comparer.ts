import type { Comparer, KeySelector, SortSpec } from './types';

let collator: Intl.Collator | undefined;

/** The culture-aware string comparison `defaultCompare` uses (internal). */
export function compareStrings(a: string, b: string): number {
  collator ??= new Intl.Collator();
  return collator.compare(a, b);
}

/**
 * Default ordering used by `orderBy`, `sortBy`, `minBy` and `maxBy`. It follows .NET's
 * `Comparer<T>.Default`:
 * - `null` / `undefined` are the smallest values (first ascending, last descending)
 * - `NaN` is smaller than every other number
 * - strings compare culture-aware in the current locale (`Intl.Collator`), like .NET's
 *   current-culture comparison; pass your own comparer for ordinal or case-insensitive order
 * - numbers, bigints, booleans and Dates compare by value
 */
export function defaultCompare(a: unknown, b: unknown): number {
  // Kept small so engines inline it into sort and minBy / maxBy loops; numbers are the hot case.
  if (typeof a === 'number' && typeof b === 'number') {
    return a < b ? -1 : a > b ? 1 : a === b ? 0 : compareNaN(a, b);
  }
  return compareOther(a, b);
}

/** At least one of `a`, `b` is `NaN`, which sorts before every other number. */
function compareNaN(a: number, b: number): number {
  const aNaN = Number.isNaN(a);
  return aNaN === Number.isNaN(b) ? 0 : aNaN ? -1 : 1;
}

function compareOther(a: unknown, b: unknown): number {
  if (a === b) return 0;
  const aMissing = a === null || a === undefined;
  const bMissing = b === null || b === undefined;
  if (aMissing || bMissing) return aMissing === bMissing ? 0 : aMissing ? -1 : 1;

  if (typeof a === 'string' && typeof b === 'string') return compareStrings(a, b);

  const x = a instanceof Date ? a.getTime() : a;
  const y = b instanceof Date ? b.getTime() : b;
  const xNaN = Number.isNaN(x);
  const yNaN = Number.isNaN(y);
  if (xNaN || yNaN) return xNaN === yNaN ? 0 : xNaN ? -1 : 1;
  if ((x as never) < (y as never)) return -1;
  if ((x as never) > (y as never)) return 1;
  return 0;
}

/** Ascending sort key. */
export function asc<T, K>(key: KeySelector<T, K>, compare?: Comparer<K>): SortSpec<T> {
  return { key, compare: (compare ?? defaultCompare) as Comparer<unknown>, descending: false };
}

/** Descending sort key. */
export function desc<T, K>(key: KeySelector<T, K>, compare?: Comparer<K>): SortSpec<T> {
  return { key, compare: (compare ?? defaultCompare) as Comparer<unknown>, descending: true };
}
