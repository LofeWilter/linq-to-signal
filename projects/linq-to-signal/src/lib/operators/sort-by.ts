import { compareStrings, defaultCompare } from '../core/comparer';
import { createArrayOperator } from '../core/create-operator';
import type { ArrayOperator, Comparer, SortSpec } from '../core/types';

interface Keyed<T> {
  readonly item: T;
  readonly keys: readonly unknown[];
}

/**
 * Stable multi-key sort. Compares by the first spec, on a tie by the next, and so on.
 * Each key selector runs once per element. Never mutates the source.
 * Powers the fluent `.orderBy(...).thenBy(...)`.
 *
 * @category Ordering
 * @linq OrderBy, ThenBy
 * @linqDiff Strings compare culture-aware with the runtime's default locale (`Intl.Collator`; in a
 * browser, the user's language). .NET uses `CultureInfo.CurrentCulture`. Pass a `compare` for
 * ordinal order.
 * @linqDiff Values of different types (a number and a string) are compared with `<` / `>` instead
 * of throwing.
 *
 * @example
 * pipe(users, sortBy(asc((u) => u.lastName), desc((u) => u.age)));
 */
export function sortBy<T>(...specs: readonly SortSpec<T>[]): ArrayOperator<T> {
  const [first] = specs;
  return createArrayOperator(
    (items) => {
      if (!first) return items;
      // Hot path. Keys are computed once per element and sorted alongside the items;
      // `Array.prototype.sort` is stable, so equal keys keep source order.
      if (specs.length === 1) {
        const pairs = items.map((item) => ({ item, key: first.key(item) }));
        pairs.sort(pairCompare(pairs, first));
        return pairs.map((pair) => pair.item);
      }
      const [, second] = specs;
      if (specs.length === 2 && second) {
        // Two keys (orderBy + thenBy) is the common multi-key case: keep both keys as fields.
        const c0 = directed(first);
        const c1 = directed(second);
        const pairs = items.map((item) => ({ item, k0: first.key(item), k1: second.key(item) }));
        pairs.sort((a, b) => c0(a.k0, b.k0) || c1(a.k1, b.k1));
        return pairs.map((pair) => pair.item);
      }
      const rows: Keyed<T>[] = items.map((item) => ({
        item,
        keys: specs.map((spec) => spec.key(item)),
      }));
      const compares = specs.map((spec, k) => keyCompare(spec.compare, spec.descending, k));
      rows.sort((a, b) => {
        for (const compare of compares) {
          const diff = compare(a, b);
          if (diff !== 0) return diff;
        }
        return 0;
      });
      return rows.map((row) => row.item);
    },
    { debugName: 'sortBy' },
  );
}

function keyCompare<T>(
  compare: Comparer<unknown>,
  descending: boolean,
  k: number,
): (a: Keyed<T>, b: Keyed<T>) => number {
  return descending
    ? (a, b) => compare(b.keys[k], a.keys[k])
    : (a, b) => compare(a.keys[k], b.keys[k]);
}

/** The spec's comparer, with the arguments swapped for a descending key. */
function directed<T>(spec: SortSpec<T>): Comparer<unknown> {
  const { compare } = spec;
  return spec.descending ? (a, b) => compare(b, a) : compare;
}

interface Pair<T> {
  readonly item: T;
  readonly key: unknown;
}

/**
 * Comparator for single-key pairs. With the default comparer and keys that are all plain
 * numbers (no `NaN`) or all strings, it uses a dedicated comparator: that code only ever sees
 * one key type, so engines optimize it far better than a shared generic one.
 */
function pairCompare<T>(
  pairs: readonly Pair<T>[],
  spec: SortSpec<T>,
): (a: Pair<T>, b: Pair<T>) => number {
  const { compare, descending } = spec;
  if (compare === defaultCompare) {
    if (pairs.every((p) => typeof p.key === 'number' && !Number.isNaN(p.key))) {
      return descending
        ? (a, b) => (b.key as number) - (a.key as number)
        : (a, b) => (a.key as number) - (b.key as number);
    }
    if (pairs.every((p) => typeof p.key === 'string')) {
      return descending
        ? (a, b) => compareStrings(b.key as string, a.key as string)
        : (a, b) => compareStrings(a.key as string, b.key as string);
    }
  }
  return descending ? (a, b) => compare(b.key, a.key) : (a, b) => compare(a.key, b.key);
}
