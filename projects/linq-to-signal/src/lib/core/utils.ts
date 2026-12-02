import { createScalarOperator } from './create-operator';
import type { KeySelector, Predicate, ScalarOperator, Selector } from './types';

/** Index of the first element that does not match `predicate`, or `items.length` if all match. */
export function firstUnmatchingIndex<T>(items: readonly T[], predicate: Predicate<T>): number {
  const index = items.findIndex((item, i) => !predicate(item, i));
  return index === -1 ? items.length : index;
}

/**
 * Throws a `TypeError` unless `value` is a number. Catches untyped data (JSON, `any`)
 * that would otherwise turn `+` into string concatenation.
 */
export function assertNumber(
  value: unknown,
  index: number,
  operator: string,
): asserts value is number {
  if (typeof value !== 'number') {
    throw new TypeError(`${operator}: expected a number at index ${index}, got ${typeof value}`);
  }
}

/**
 * Groups `items` into a `Map` by key (SameValueZero). Keys keep first-occurrence order,
 * items keep source order, and `key` is called exactly once per element.
 */
export function groupIntoMap<T, K>(items: Iterable<T>, key: KeySelector<T, K>): Map<K, T[]> {
  return group(items, key, false);
}

/**
 * Like `groupIntoMap`, but leaves out elements whose key is `null` or `undefined`: in joins
 * those keys never match anything, as in .NET (and SQL).
 */
export function joinLookup<T, K>(items: Iterable<T>, key: KeySelector<T, K>): Map<K, T[]> {
  return group(items, key, true);
}

function group<T, K>(
  items: Iterable<T>,
  key: KeySelector<T, K>,
  skipMissingKeys: boolean,
): Map<K, T[]> {
  const lookup = new Map<K, T[]>();
  for (const item of items) {
    const k = key(item);
    if (skipMissingKeys && (k === null || k === undefined)) continue;
    const bucket = lookup.get(k);
    if (bucket) bucket.push(item);
    else lookup.set(k, [item]);
  }
  return lookup;
}

/** A number or a missing value, as accepted by `sum`, `min`, `max` and `average`. */
export type NullableNumber = number | null | undefined;

/**
 * Reads one value for `sum`, `min`, `max` and `average`: `undefined` for a missing value
 * (`null` / `undefined`, skipped like .NET's `Nullable<T>` overloads), otherwise the number.
 * Throws a `TypeError` on any other value.
 */
export function readNumber(value: unknown, index: number, operator: string): number | undefined {
  if (value === null || value === undefined) return undefined;
  assertNumber(value, index, operator);
  return value;
}

const identity = (item: unknown): unknown => item;

/**
 * Shared implementation of `min` and `max`. `null` / `undefined` are skipped; no values gives
 * `undefined`. `NaN` follows .NET: `min` returns `NaN` if any value is `NaN`, `max` ignores
 * `NaN` unless every value is `NaN`.
 */
export function extremum(
  operator: 'min' | 'max',
  selector?: Selector<unknown, NullableNumber>,
): ScalarOperator<unknown, number | undefined> {
  const pick: Selector<unknown, unknown> = selector ?? identity;
  return createScalarOperator(
    operator === 'min' ? (items) => minOf(items, pick) : (items) => maxOf(items, pick),
    {
      debugName: operator,
    },
  );
}

// Hot paths: one loop per operator with no per-element branching on the operator or the
// selector, and a plain number plus a flag instead of a `number | undefined` accumulator.

function minOf(items: readonly unknown[], pick: Selector<unknown, unknown>): number | undefined {
  let found = false;
  let result = 0;
  for (let i = 0; i < items.length; i++) {
    const value = readNumber(pick(items[i], i), i, 'min');
    if (value === undefined) continue;
    if (Number.isNaN(value)) return NaN;
    if (!found || value < result) {
      result = value;
      found = true;
    }
  }
  return found ? result : undefined;
}

function maxOf(items: readonly unknown[], pick: Selector<unknown, unknown>): number | undefined {
  let found = false;
  let result = 0;
  let sawNaN = false;
  for (let i = 0; i < items.length; i++) {
    const value = readNumber(pick(items[i], i), i, 'max');
    if (value === undefined) continue;
    if (Number.isNaN(value)) sawNaN = true;
    else if (!found || value > result) {
      result = value;
      found = true;
    }
  }
  if (found) return result;
  return sawNaN ? NaN : undefined;
}

/** Shared by `sum` and `average`: the total and the number of non-missing values. */
export function totalOf(
  items: readonly unknown[],
  operator: string,
  selector?: Selector<unknown, NullableNumber>,
): { total: number; count: number } {
  const pick: Selector<unknown, unknown> = selector ?? identity;
  let total = 0;
  let count = 0;
  for (let i = 0; i < items.length; i++) {
    const value = readNumber(pick(items[i], i), i, operator);
    if (value === undefined) continue;
    total += value;
    count++;
  }
  return { total, count };
}
