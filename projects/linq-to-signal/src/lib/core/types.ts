import type { Signal } from '@angular/core';

/** A read-only array signal: the input of every operator. */
export type Source<T> = Signal<readonly T[]>;

/**
 * Anything with a `value` signal and `hasValue()`: Angular's `resource()`, `httpResource()`
 * and `rxResource()` all match. `from()` accepts one directly.
 */
export interface ResourceLike<T> {
  readonly value: Signal<T>;
  hasValue(): boolean;
  /** Read by the query's `isLoading()` when present. */
  readonly isLoading?: Signal<boolean>;
  /** Read by the query's `error()` when present. */
  readonly error?: Signal<Error | undefined>;
}

/**
 * The loading state of a query's sources, on every query and every single value from `from()`.
 *
 * This is not part of LINQ: a .NET sequence is there or it is not. A query over a resource reads
 * `[]` while it loads and when the request fails, so the array alone cannot tell "no results"
 * from "still loading" or "failed". The status travels with the query, so a component that only
 * receives the query (from a service, or as an input) does not also need the resource.
 *
 * - `isLoading()`: a resource source is loading (or reloading).
 * - `error()`: the error of the first failed resource source, else `undefined`.
 * - `hasValue()`: every resource source has a value. Always `true` without resources.
 *
 * Two-source operators (`join`, `concat`, `union`...) combine the status of both sources.
 * Results of `pipe()` have no status: start the query with `from()` to keep it.
 */
export interface QueryStatus {
  readonly isLoading: Signal<boolean>;
  readonly error: Signal<Error | undefined>;
  readonly hasValue: Signal<boolean>;
}

/** A single value from a query (`count`, `firstOrDefault`, `toMap`...), with the query's status. */
export type QueryValue<T> = Signal<T> & QueryStatus;

/**
 * A value, a signal of it, or a resource of it. Signals and resources may also hold
 * `undefined` / `null`, which `from()` reads as empty.
 */
export type SourceOf<X> = X | Signal<X | null | undefined> | ResourceLike<X | null | undefined>;

/** Options for `from()`. */
export interface FromOptions {
  /**
   * While a resource source loads (for example after its parameters change), keep the last
   * elements instead of reading as empty, and keep `hasValue()` `true`. `isLoading()` still
   * tells you that new data is on the way. A failed request still reads as empty. Has no effect
   * on sources without a loading state.
   *
   * Like `isLoading()`, this is not part of LINQ: it exists because a resource drops its value
   * while it loads new parameters.
   */
  readonly keepPrevious?: boolean;
}

/** What `from()` accepts for arrays: a plain array is a constant. */
export type QuerySource<T> = SourceOf<readonly T[]>;

/** A `Map` source: `from()` queries its entries as `{ key, value }`. */
export type MapSource<K, V> = SourceOf<ReadonlyMap<K, V>>;

/** A `Set` source: `from()` queries its members. */
export type SetSource<T> = SourceOf<ReadonlySet<T>>;

/**
 * A plain object used as a dictionary (a `type` alias or `Record`, not an `interface`):
 * `from()` queries its own enumerable string keys as `{ key, value }`.
 */
export type RecordSource<R extends Readonly<Record<string, unknown>>> = SourceOf<R>;

/**
 * The element type `from()` gives for a plain object `R`: one `{ key, value }` per key.
 * Number keys come back as strings, as `Object.entries` returns them.
 */
export type RecordEntry<R> = {
  [K in Exclude<keyof R, symbol>]-?: KeyValue<K extends number ? `${K}` : K, R[K]>;
}[Exclude<keyof R, symbol>];

/**
 * Result of `toRecord`. With literal keys such as `'open' | 'done'`, some may not occur in the
 * data, so they are optional. With `string` or `number` keys it is a plain `Record`.
 */
export type RecordOf<K extends string | number, V> = Readonly<
  string extends K ? Record<K, V> : number extends K ? Record<K, V> : Partial<Record<K, V>>
>;

/** A value or a signal of that value. Lets operator parameters be reactive. */
export type ValueOrSignal<T> = T | Signal<T>;

/** A pipeable operator: takes a signal and returns a derived signal. */
export type Operator<I, O> = (source: Signal<I>) => Signal<O>;

/** Array in, array out (where, select, take, orderBy, ...). */
export type ArrayOperator<T, R = T> = Operator<readonly T[], readonly R[]>;

/** Array in, single value out (count, sum, firstOrDefault, ...). */
export type ScalarOperator<T, R> = Operator<readonly T[], R>;

export type Predicate<T> = (item: T, index: number) => boolean;
/** A predicate that also narrows the element type to `S`. */
export type TypeGuard<T, S extends T> = (item: T, index: number) => item is S;
export type Selector<T, R> = (item: T, index: number) => R;
export type KeySelector<T, K> = (item: T) => K;
export type Comparer<T> = (a: T, b: T) => number;
export type EqualityComparer<T> = (a: T, b: T) => boolean;

/** One sort key used by `sortBy` / `thenBy`. Build it with `asc()` / `desc()`. */
export interface SortSpec<T> {
  readonly key: KeySelector<T, unknown>;
  readonly compare: Comparer<unknown>;
  readonly descending: boolean;
}

/**
 * Result element of `groupBy`. Iterable like .NET's `IGrouping`: `for (const x of group)`
 * walks the items, which are also available as `items`.
 */
export interface Grouping<K, T> extends Iterable<T> {
  readonly key: K;
  readonly items: readonly T[];
}

/** Result element of `countBy` and `aggregateBy`, like .NET's `KeyValuePair`. */
export interface KeyValue<K, V> {
  readonly key: K;
  readonly value: V;
}

/**
 * Result of `toLookup`: a read-only `Map` from key to elements whose `get` returns an empty
 * array for a missing key, like the indexer of .NET's `ILookup`.
 */
export interface Lookup<K, T> extends ReadonlyMap<K, readonly T[]> {
  get(key: K): readonly T[];
}
