import { computed, isSignal } from '@angular/core';
import type { Signal } from '@angular/core';
import * as op from '../operators';
import { asc, desc } from './comparer';
import { shallowArrayEqual } from './equality';
import { mergeStatus, readyStatus, resourceStatus, statusOf } from './status';
import type { ScalarOperatorOptions } from './create-operator';
import type { NullableNumber } from './utils';
import type {
  ArrayOperator,
  Comparer,
  EqualityComparer,
  FromOptions,
  Grouping,
  KeySelector,
  KeyValue,
  Lookup,
  Predicate,
  MapSource,
  QuerySource,
  QueryStatus,
  QueryValue,
  RecordEntry,
  RecordOf,
  RecordSource,
  ResourceLike,
  Selector,
  SetSource,
  SourceOf,
  SortSpec,
  Source,
  TypeGuard,
  ValueOrSignal,
} from './types';

/**
 * Fluent, LINQ-like wrapper. A `Query<T>` IS a `Signal<readonly T[]>`:
 * call it to read, use it in templates, pass it to `computed`/`effect`.
 *
 * The member docs are generated from the operators' JSDoc by `npm run docs`: edit the operator.
 */
export interface Query<T> extends Signal<readonly T[]>, QueryStatus {
  /**
   * Keeps the elements that match `predicate`. With a type guard, the result
   * element type is narrowed to `S` (replaces LINQ `OfType` / `Cast`).
   *
   * @linq Where
   *
   * @example
   * from(users).where((u) => u.age >= minAge());
   * from(users).where((u): u is Admin => u.role === 'admin'); // Signal<readonly Admin[]>
   */
  where<S extends T>(predicate: TypeGuard<T, S>): Query<S>;
  where(predicate: Predicate<T>): Query<T>;
  /**
   * Projects every element.
   *
   * Returning new objects (`(u) => ({ ...u })`) defeats equality: everything downstream
   * recomputes. Select primitives or existing references when you can.
   *
   * @linq Select
   *
   * @example
   * from(users).select((u) => u.name);
   */
  select<R>(selector: Selector<T, R>): Query<R>;
  /**
   * Projects every element to an iterable (array, `Set`, generator...) and flattens the
   * result one level.
   *
   * Strings are iterable too: `selectMany((u) => u.name)` yields single characters.
   *
   * @linq SelectMany
   * @linqDiff No result-selector overload. Chain `select` instead.
   *
   * @example
   * from(orders).selectMany((o) => o.lines);
   */
  selectMany<R>(selector: Selector<T, Iterable<R>>): Query<R>;
  /**
   * Returns the first `count` elements. `count` may be a signal.
   *
   * @linq Take
   *
   * @example
   * from(items).take(pageSize);
   */
  take(count: ValueOrSignal<number>): Query<T>;
  /**
   * Skips the first `count` elements. `count` may be a signal.
   *
   * @linq Skip
   *
   * @example
   * from(items).skip(computed(() => page() * pageSize)).take(pageSize);
   */
  skip(count: ValueOrSignal<number>): Query<T>;
  /**
   * Returns the last `count` elements. `count` may be a signal; negative and `NaN` count as `0`,
   * fractions are truncated. A count past the length returns everything.
   *
   * @linq TakeLast
   *
   * @example
   * from(messages).takeLast(50);
   */
  takeLast(count: ValueOrSignal<number>): Query<T>;
  /**
   * Returns everything except the last `count` elements. `count` may be a signal; negative and
   * `NaN` count as `0`, fractions are truncated. A count past the length returns `[]`.
   *
   * @linq SkipLast
   *
   * @example
   * from(rows).skipLast(1); // drop a trailing totals row
   */
  skipLast(count: ValueOrSignal<number>): Query<T>;
  /**
   * Returns elements from the start while `predicate` is true.
   *
   * @linq TakeWhile
   *
   * @example
   * from(log).takeWhile((e) => e.level !== 'error'); // everything before the first error
   */
  takeWhile(predicate: Predicate<T>): Query<T>;
  /**
   * Skips elements from the start while `predicate` is true, then returns the rest.
   *
   * @linq SkipWhile
   *
   * @example
   * from(lines).skipWhile((l) => l.startsWith('#')); // drop the leading comments
   */
  skipWhile(predicate: Predicate<T>): Query<T>;
  /**
   * Splits the sequence into arrays of `size` elements, in order; the last chunk may be shorter.
   * Empty -> `[]`. `size` may be a signal and must be an integer `>= 1`, otherwise reading the
   * result throws a `RangeError`. Chunks are compared element-wise, so a recomputation that
   * yields the same chunks does not notify downstream.
   *
   * @linq Chunk
   *
   * @example
   * const rows = from(products).chunk(columns); // grid rows
   */
  chunk(size: ValueOrSignal<number>): Query<readonly T[]>;
  /**
   * Removes duplicates (SameValueZero), keeping the first occurrence.
   *
   * @linq Distinct
   *
   * @example
   * from(tags).distinct();
   */
  distinct(): Query<T>;
  /**
   * Removes elements whose key (SameValueZero) was already seen, keeping the first one.
   * `key` runs once per element.
   *
   * @linq DistinctBy
   *
   * @example
   * from(events).distinctBy((e) => e.userId); // first event per user
   */
  distinctBy<K>(key: KeySelector<T, K>): Query<T>;
  /**
   * Stable ascending sort by `key`. Never mutates the source.
   * Shorthand for `sortBy(asc(key, compare))`.
   *
   * @linq OrderBy
   * @linqDiff Strings compare culture-aware with the runtime's default locale (`Intl.Collator`; in a
   * browser, the user's language). .NET uses `CultureInfo.CurrentCulture`. Pass a `compare` for
   * ordinal order.
   * @linqDiff Values of different types (a number and a string) are compared with `<` / `>` instead
   * of throwing.
   *
   * @example
   * from(users).orderBy((u) => u.lastName);
   */
  orderBy<K>(key: KeySelector<T, K>, compare?: Comparer<K>): OrderedQuery<T>;
  /**
   * Stable descending sort by `key`. Never mutates the source.
   * Shorthand for `sortBy(desc(key, compare))`.
   *
   * @linq OrderByDescending
   * @linqDiff Strings compare culture-aware with the runtime's default locale (`Intl.Collator`; in a
   * browser, the user's language). .NET uses `CultureInfo.CurrentCulture`. Pass a `compare` for
   * ordinal order.
   * @linqDiff Values of different types (a number and a string) are compared with `<` / `>` instead
   * of throwing.
   *
   * @example
   * from(posts).orderByDescending((p) => p.publishedAt);
   */
  orderByDescending<K>(key: KeySelector<T, K>, compare?: Comparer<K>): OrderedQuery<T>;
  /**
   * Returns the elements in reverse order, without mutating the source. Empty -> `[]`.
   * After `orderBy`, this is not a stable descending sort (equal keys come out reversed),
   * and the result is a plain `Query` (no `thenBy`); use `orderByDescending` instead.
   *
   * @linq Reverse
   *
   * @example
   * from(messages).reverse();
   */
  reverse(): Query<T>;
  /**
   * Groups elements by `key` (SameValueZero). Groups appear in order of first occurrence,
   * items keep source order. Each group is iterable, like .NET's `IGrouping`, and also exposes
   * its items as `items`. A recomputation that yields the same groups does not notify
   * downstream.
   *
   * @linq GroupBy
   * @linqDiff Each group is iterable and has a `key`, like `IGrouping<K, T>`. It also exposes its
   * items as `items`.
   * @linqDiff No element-selector or result-selector overloads. Chain `select` instead.
   *
   * @example
   * from(tasks).groupBy((t) => t.status);
   */
  groupBy<K>(key: KeySelector<T, K>): Query<Grouping<K, T>>;
  /**
   * Number of elements per key (SameValueZero) as `{ key, value }` (like .NET's `KeyValuePair`),
   * one entry per key in order of first occurrence.
   * Returns an array, so it chains (`orderByDescending`, `take`, ...). Empty -> `[]`. `key` runs
   * once per element. A recomputation that yields the same counts does not notify downstream.
   *
   * @linq CountBy
   * @linqDiff The result elements are `{ key, value }`, the camelCase shape of `KeyValuePair` (`.Key`
   * / `.Value`).
   * @linqDiff Keys keep their order of first occurrence. .NET does not document an order.
   * @linqDiff `null` / `undefined` keys work. .NET stores the results in a `Dictionary`, which
   * rejects `null` keys.
   *
   * @example
   * from(tasks).countBy((t) => t.status); // [{ key: 'open', value: 3 }, ...]
   */
  countBy<K>(key: KeySelector<T, K>): Query<KeyValue<K, number>>;
  /**
   * Folds the elements of each key (SameValueZero) into one value, in one pass: like `groupBy`
   * followed by `aggregate` per group. One entry per key, in order of first occurrence.
   * Empty -> `[]`. `key` runs once per element.
   *
   * Each key starts from `seedSelector(key)`, a factory called once per key on every run, so
   * no seed object is shared between keys or recomputations. As with `aggregate`, the
   * accumulator should return a new value instead of mutating `acc`. Entries are compared by
   * key and by value (`options.equal`, default `Object.is`), so pass `options.equal` when the
   * value is an object.
   *
   * @linq AggregateBy
   * @linqDiff The result elements are `{ key, value }`, the camelCase shape of `KeyValuePair` (`.Key`
   * / `.Value`).
   * @linqDiff Keys keep their order of first occurrence. .NET does not document an order.
   * @linqDiff `null` / `undefined` keys work. .NET stores the results in a `Dictionary`, which
   * rejects `null` keys.
   * @linqDiff Only takes a seed **factory** (`seedSelector`). .NET also has an overload that takes a
   * seed value.
   *
   * @example
   * from(orders).aggregateBy((o) => o.customerId, () => 0, (sum, o) => sum + o.amount);
   */
  aggregateBy<K, A>(
    key: KeySelector<T, K>,
    seedSelector: (key: K) => A,
    accumulator: (acc: A, item: T) => A,
    options?: { readonly equal?: (a: A, b: A) => boolean },
  ): Query<KeyValue<K, A>>;
  /**
   * Appends `other` to the end of the sequence. Keeps duplicates. Reacts to both.
   *
   * @linq Concat
   *
   * @example
   * from(pinned).concat(recent);
   */
  concat(other: Source<T>): Query<T>;
  /**
   * Adds `value` to the end of the sequence. Keeps duplicates. `value` is a plain value,
   * not a signal; for reactive extra elements use `concat(otherSignal)`.
   *
   * @linq Append
   *
   * @example
   * from(steps).append(finalStep);
   */
  append(value: T): Query<T>;
  /**
   * Adds `value` to the start of the sequence. Keeps duplicates. `value` is a plain value,
   * not a signal; for reactive extra elements use `concat(otherSignal)`.
   *
   * @linq Prepend
   *
   * @example
   * from(countryNames).prepend('Any');
   */
  prepend(value: T): Query<T>;
  /**
   * Distinct elements (SameValueZero) of both sequences, source first. Reacts to both.
   *
   * @linq Union
   *
   * @example
   * from(localTags).union(remoteTags);
   */
  union(other: Source<T>): Query<T>;
  /**
   * Distinct elements (SameValueZero) of the sequence that also appear in `other`,
   * in source order. Reacts to both.
   *
   * @linq Intersect
   *
   * @example
   * from(myTags).intersect(filterTags);
   */
  intersect(other: Source<T>): Query<T>;
  /**
   * Distinct elements (SameValueZero) of the sequence that do NOT appear in `other`,
   * in source order. Reacts to both.
   *
   * @linq Except
   *
   * @example
   * from(allTags).except(usedTags);
   */
  except(other: Source<T>): Query<T>;
  /**
   * Elements of the sequence, then of `other`, skipping elements whose key (SameValueZero)
   * was already seen; the first element for each key wins. `key` runs once per element of
   * both sequences. Reacts to both.
   *
   * @linq UnionBy
   *
   * @example
   * from(localUsers).unionBy(remoteUsers, (u) => u.id);
   */
  unionBy<K>(other: Source<T>, key: KeySelector<T, K>): Query<T>;
  /**
   * Elements whose key (SameValueZero) is in `keys`, in source order and distinct by key:
   * the first element for each key wins. Takes a sequence of keys, not elements. `key` runs
   * once per element. Reacts to both.
   *
   * @linq IntersectBy
   *
   * @example
   * from(users).intersectBy(selectedIds, (u) => u.id);
   */
  intersectBy<K>(keys: Source<K>, key: KeySelector<T, K>): Query<T>;
  /**
   * Elements whose key (SameValueZero) is NOT in `keys`, in source order and distinct by key:
   * the first element for each key wins. Takes a sequence of keys, not elements. `key` runs
   * once per element. Reacts to both.
   *
   * @linq ExceptBy
   *
   * @example
   * from(users).exceptBy(hiddenIds, (u) => u.id);
   */
  exceptBy<K>(keys: Source<K>, key: KeySelector<T, K>): Query<T>;
  /**
   * Pairs elements by index; the result is as long as the shorter sequence. Reacts to both.
   * Without a selector it returns `[first, second]` tuples, compared element-wise, so a
   * recomputation that yields the same pairs does not notify downstream.
   *
   * @linq Zip
   * @linqDiff Without a selector the result is a `[first, second]` array, not a value tuple with
   * `.First` / `.Second`. Destructure it: `([name, score]) => ...`.
   * @linqDiff The selector also receives the index.
   * @linqDiff No three-sequence overload.
   *
   * @example
   * from(names).zip(scores, (name, score) => `${name}: ${score}`);
   */
  zip<U>(other: Source<U>): Query<readonly [T, U]>;
  zip<U, R>(other: Source<U>, selector: (first: T, second: U, index: number) => R): Query<R>;
  /**
   * Inner join on equal keys (SameValueZero). Outer elements without a match are dropped.
   * `null` / `undefined` keys never match, as in .NET.
   * Result order: outer order, then inner order for each outer element. Reacts to both.
   * Hash join: O(n + m), each key selector runs once per element.
   *
   * @linq Join
   *
   * @example
   * from(orders).join(customers, (o) => o.customerId, (c) => c.id, (o, c) => ({ ...o, customer: c.name }));
   */
  join<I, K, R>(
    inner: Source<I>,
    outerKey: KeySelector<T, K>,
    innerKey: KeySelector<I, K>,
    resultSelector: (outer: T, inner: I) => R,
  ): Query<R>;
  /**
   * One result per outer element, in outer order, with all inner elements whose key matches
   * (SameValueZero), in inner order. Outer elements without matches get an empty array.
   * `null` / `undefined` keys never match, as in .NET.
   * Reacts to both. Each key selector runs once per element.
   *
   * Returning new objects from `resultSelector` defeats equality: everything downstream
   * recomputes. Return primitives or existing references when you can.
   *
   * @linq GroupJoin
   *
   * @example
   * from(customers).groupJoin(orders, (c) => c.id, (o) => o.customerId, (c, os) => os.length);
   */
  groupJoin<I, K, R>(
    inner: Source<I>,
    outerKey: KeySelector<T, K>,
    innerKey: KeySelector<I, K>,
    resultSelector: (outer: T, inners: readonly I[]) => R,
  ): Query<R>;
  /**
   * Left outer join on equal keys (SameValueZero; `null` / `undefined` keys never match, as in
   * .NET). Like `join`, but an outer element without a match gives one result with `inner` =
   * `undefined`. Result order: outer order, then inner order for each outer element. Reacts to
   * both; each key selector runs once per element. `undefined` means "no match", so it is
   * ambiguous if `inner` itself contains `undefined`.
   *
   * @linq LeftJoin
   * @linqDiff The missing side is `undefined`. For reference types that is .NET's `null`; for value
   * types .NET would pass `default(T)` (`0`, `false`). It is ambiguous if a sequence itself contains
   * `undefined`.
   *
   * @example
   * from(orders).leftJoin(customers, (o) => o.customerId, (c) => c.id, (o, c) => c?.name ?? '(deleted)');
   */
  leftJoin<I, K, R>(
    inner: Source<I>,
    outerKey: KeySelector<T, K>,
    innerKey: KeySelector<I, K>,
    resultSelector: (outer: T, inner: I | undefined) => R,
  ): Query<R>;
  /**
   * Right outer join on equal keys (SameValueZero; `null` / `undefined` keys never match, as in
   * .NET). Every inner element appears; one without a matching outer element gives one result
   * with `outer` = `undefined`. Result order: inner order, then outer order for each inner
   * element. Reacts to both; each key selector runs once per element. `undefined` means "no
   * match", so it is ambiguous if the source itself contains `undefined`.
   *
   * @linq RightJoin
   * @linqDiff The missing side is `undefined`. For reference types that is .NET's `null`; for value
   * types .NET would pass `default(T)` (`0`, `false`). It is ambiguous if a sequence itself contains
   * `undefined`.
   *
   * @example
   * from(orders).rightJoin(customers, (o) => o.customerId, (c) => c.id, (o, c) => [c.name, o?.id]);
   */
  rightJoin<I, K, R>(
    inner: Source<I>,
    outerKey: KeySelector<T, K>,
    innerKey: KeySelector<I, K>,
    resultSelector: (outer: T | undefined, inner: I) => R,
  ): Query<R>;

  /**
   * Number of elements (matching `predicate`, if given).
   *
   * @linq Count
   *
   * @example
   * const unread = from(messages).count((m) => !m.read);
   */
  count(predicate?: Predicate<T>): QueryValue<number>;
  /**
   * `true` if the sequence has any element (matching `predicate`, if given).
   *
   * @linq Any
   *
   * @example
   * const hasErrors = from(fields).any((f) => f.invalid);
   */
  any(predicate?: Predicate<T>): QueryValue<boolean>;
  /**
   * `true` if every element matches `predicate` (also `true` for an empty sequence).
   *
   * @linq All
   *
   * @example
   * const allPaid = from(invoices).all((i) => i.paid);
   */
  all(predicate: Predicate<T>): QueryValue<boolean>;
  /**
   * `true` if the sequence contains `value`.
   *
   * Default equality is SameValueZero (like `Array.prototype.includes` and `Set`),
   * so `NaN` is found and `0` equals `-0`.
   *
   * @linq Contains
   *
   * @example
   * const isPicked = from(pickedIds).contains(id);
   */
  contains(value: T, equals?: EqualityComparer<T>): QueryValue<boolean>;
  /**
   * `true` when both sequences have the same length and pairwise-equal elements in the same
   * order. Reacts to both. Default equality is SameValueZero (`NaN` equals `NaN`, `0` equals
   * `-0`), like `contains` and the set operators.
   *
   * @linq SequenceEqual
   *
   * @example
   * const unchanged = from(draft).sequenceEqual(saved);
   */
  sequenceEqual(other: Source<T>, equals?: EqualityComparer<T>): QueryValue<boolean>;
  /**
   * First element (matching `predicate`, if given), or `defaultValue`.
   *
   * @linq FirstOrDefault
   * @linqDiff There is no overload that takes only a default value: pass `undefined` as the predicate,
   * for example `firstOrDefault(undefined, fallback)`.
   *
   * @example
   * const firstError = from(results).firstOrDefault((r) => r.error !== undefined);
   */
  firstOrDefault(predicate?: Predicate<T>): QueryValue<T | undefined>;
  firstOrDefault(predicate: Predicate<T> | undefined, defaultValue: T): QueryValue<T>;
  /**
   * Last element (matching `predicate`, if given), or `defaultValue`.
   *
   * @linq LastOrDefault
   * @linqDiff There is no overload that takes only a default value: pass `undefined` as the predicate,
   * for example `firstOrDefault(undefined, fallback)`.
   *
   * @example
   * const lastSaved = from(revisions).lastOrDefault((r) => r.saved);
   */
  lastOrDefault(predicate?: Predicate<T>): QueryValue<T | undefined>;
  lastOrDefault(predicate: Predicate<T> | undefined, defaultValue: T): QueryValue<T>;
  /**
   * Element at `index`, or `defaultValue` when out of range. `index` may be a signal. As in .NET,
   * a negative index is out of range. An element that is itself `undefined` or `null`
   * is returned as is.
   *
   * @linq ElementAtOrDefault
   * @linqDiff Takes an optional default value. .NET has no such overload.
   * @linqDiff Fractional indexes are truncated and `NaN` means `0`. There is no `^1` (from the end)
   * form: use `lastOrDefault` or `takeLast`.
   *
   * @example
   * const selected = from(items).elementAtOrDefault(selectedIndex);
   */
  elementAtOrDefault(index: ValueOrSignal<number>): QueryValue<T | undefined>;
  elementAtOrDefault(index: ValueOrSignal<number>, defaultValue: T): QueryValue<T>;
  /**
   * The only element (matching `predicate`, if given), or `defaultValue` when there is none.
   * Reading the result throws an `Error` when two or more elements match: "single" is an
   * assertion about the data. Stops at the second match.
   *
   * @linq SingleOrDefault
   * @linqDiff There is no overload that takes only a default value: pass `undefined` as the predicate,
   * for example `firstOrDefault(undefined, fallback)`.
   *
   * @example
   * const current = from(sessions).singleOrDefault((s) => s.active);
   */
  singleOrDefault(predicate?: Predicate<T>): QueryValue<T | undefined>;
  singleOrDefault(predicate: Predicate<T> | undefined, defaultValue: T): QueryValue<T>;
  /* eslint-disable @typescript-eslint/unified-signatures -- `this`-typed overloads allow sum() only on Query<number> */
  /**
   * Sum of the elements (or of `selector` results). `null` / `undefined` are skipped, like
   * .NET's `Nullable<T>` overloads. Empty sequence -> `0`. Throws a `TypeError` on any other
   * non-number value. No overflow check (JavaScript numbers are doubles).
   *
   * @linq Sum
   * @linqDiff No overflow check: JavaScript numbers are doubles. .NET throws `OverflowException` for
   * `int`, `long` and `decimal`.
   *
   * @example
   * const total = from(cart).sum((line) => line.price * line.qty);
   */
  sum(this: Query<NullableNumber>): QueryValue<number>;
  sum(selector: Selector<T, NullableNumber>): QueryValue<number>;
  /**
   * Smallest element (or `selector` result). `null` / `undefined` are skipped; no values ->
   * `undefined`; any `NaN` -> `NaN` (as in .NET). Throws a `TypeError` on any other non-number value.
   *
   * @linq Min
   * @linqDiff Numbers only. .NET's generic `Min` / `Max` also work on any `IComparable` (strings,
   * dates): use `minBy` / `maxBy` for those.
   *
   * @example
   * const cheapest = from(products).min((p) => p.price);
   */
  min(this: Query<NullableNumber>): QueryValue<number | undefined>;
  min(selector: Selector<T, NullableNumber>): QueryValue<number | undefined>;
  /**
   * Largest element (or `selector` result). `null` / `undefined` are skipped; no values ->
   * `undefined`; `NaN` is ignored unless every value is `NaN` (as in .NET). Throws a `TypeError` on any other non-number value.
   *
   * @linq Max
   * @linqDiff Numbers only. .NET's generic `Min` / `Max` also work on any `IComparable` (strings,
   * dates): use `minBy` / `maxBy` for those.
   *
   * @example
   * const highest = from(bids).max((b) => b.amount);
   */
  max(this: Query<NullableNumber>): QueryValue<number | undefined>;
  max(selector: Selector<T, NullableNumber>): QueryValue<number | undefined>;
  /**
   * Arithmetic mean of the elements (or of `selector` results). `null` / `undefined` are skipped
   * and not counted, like .NET's `Nullable<T>` overloads. No values -> `undefined`. Throws a
   * `TypeError` on any other non-number value.
   *
   * @linq Average
   *
   * @example
   * const rating = from(reviews).average((r) => r.stars); // undefined while empty
   */
  average(this: Query<NullableNumber>): QueryValue<number | undefined>;
  average(selector: Selector<T, NullableNumber>): QueryValue<number | undefined>;
  /* eslint-enable @typescript-eslint/unified-signatures */
  /**
   * Element with the smallest key. Empty sequence -> `undefined`. Elements whose key is
   * `null` or `undefined` are skipped; on ties the first element wins. Keys compare with
   * `compare` (default `defaultCompare`).
   *
   * @linq MinBy
   * @linqDiff Strings compare culture-aware with the runtime's default locale (`Intl.Collator`; in a
   * browser, the user's language). .NET uses `CultureInfo.CurrentCulture`. Pass a `compare` for
   * ordinal order.
   * @linqDiff Values of different types (a number and a string) are compared with `<` / `>` instead
   * of throwing.
   *
   * @example
   * const youngest = from(users).minBy((u) => u.age);
   */
  minBy<K>(key: KeySelector<T, K>, compare?: Comparer<K>): QueryValue<T | undefined>;
  /**
   * Element with the largest key. Empty sequence -> `undefined`. Elements whose key is
   * `null` or `undefined` are skipped; on ties the first element wins. Keys compare with
   * `compare` (default `defaultCompare`).
   *
   * @linq MaxBy
   * @linqDiff Strings compare culture-aware with the runtime's default locale (`Intl.Collator`; in a
   * browser, the user's language). .NET uses `CultureInfo.CurrentCulture`. Pass a `compare` for
   * ordinal order.
   * @linqDiff Values of different types (a number and a string) are compared with `<` / `>` instead
   * of throwing.
   *
   * @example
   * const latest = from(posts).maxBy((p) => p.publishedAt);
   */
  maxBy<K>(key: KeySelector<T, K>, compare?: Comparer<K>): QueryValue<T | undefined>;
  /**
   * Folds the sequence into one value, starting from `seed`. Empty sequence -> `seed`.
   * Pass `options.equal` when the result is an object.
   *
   * The accumulator must return a new value and must not mutate `acc` or `seed`:
   * the seed is shared between recomputations, and a mutated `acc` returns the same
   * reference, so the result looks unchanged.
   * - Good: `(acc, x) => [...acc, x]`
   * - Bad: `(acc, x) => { acc.push(x); return acc; }`
   *
   * @linq Aggregate
   * @linqDiff Always takes a seed. The overloads without a seed or with a result selector are not
   * provided: chain `select`.
   * @linqDiff The accumulator also receives the index.
   *
   * @example
   * from(cart).aggregate(0, (total, line) => total + line.price * line.qty);
   */
  aggregate<A>(
    seed: A,
    accumulator: (acc: A, item: T, index: number) => A,
    options?: ScalarOperatorOptions<A>,
  ): QueryValue<A>;
  /**
   * A `Map` from `key(item)` to the element, or to `value(item, index)`, in source order.
   * Reading the result throws an `Error` on a duplicate key (SameValueZero), since a silent
   * last-wins would lose data. Empty -> empty map. `key` runs once per element. The map is
   * shared by every reader, so it is typed `ReadonlyMap`. A recomputation that yields the same
   * entries in the same order does not notify downstream.
   *
   * @linq ToDictionary
   * @linqDiff Returns a `ReadonlyMap` that keeps insertion order. The order of a .NET `Dictionary` is
   * not guaranteed.
   * @linqDiff `null` / `undefined` keys work. .NET throws `ArgumentNullException`.
   *
   * @example
   * const usersById = from(users).toMap((u) => u.id); // usersById().get(order.userId)
   */
  toMap<K>(key: KeySelector<T, K>): QueryValue<ReadonlyMap<K, T>>;
  toMap<K, V>(key: KeySelector<T, K>, value: Selector<T, V>): QueryValue<ReadonlyMap<K, V>>;
  /**
   * A plain object from `key(item)` to the element, or to `value(item, index)`: the same as
   * `toMap`, but usable in JSON and with `record[key]` / `record.key` in templates. Keys must be
   * strings or numbers; numbers become strings, as in any JavaScript object. Reading the result
   * throws a `TypeError` for any other key (including `null` / `undefined`) and an `Error` on a
   * duplicate key, since a silent last-wins would lose data. Empty -> `{}`. With literal keys
   * (`'open' | 'done'`) the result's values are optional, since a key may not occur in the data:
   * read them with `record.done ?? 0`. `key` runs once per element. A recomputation that yields the same entries in the same order does not notify
   * downstream.
   *
   * @linq ToDictionary
   * @linqDiff Returns a plain object, so keys are strings: a number key `1` is stored as `'1'`, and
   * `1` and `'1'` count as duplicates. Use `toMap` to keep key types.
   * @linqDiff Keys iterate in JavaScript object order: integer-like keys first, ascending, then the
   * others in insertion order. The order of a .NET `Dictionary` is not guaranteed.
   *
   * @example
   * const pricesBySku = from(products).toRecord((p) => p.sku, (p) => p.price); // { a1: 3, b7: 12 }
   * // Counts by name, for a template: {{ counts().open ?? 0 }} open
   * const counts = from(tasks).countBy((t) => t.status).toRecord((e) => e.key, (e) => e.value);
   */
  toRecord<K extends string | number>(key: KeySelector<T, K>): QueryValue<RecordOf<K, T>>;
  toRecord<K extends string | number, V>(
    key: KeySelector<T, K>,
    value: Selector<T, V>,
  ): QueryValue<RecordOf<K, V>>;
  /**
   * A `Lookup` (read-only `Map`) from key (SameValueZero) to the elements with that key: the same
   * grouping as `groupBy` (keys in first-occurrence order, items in source order), for keyed
   * access. As with .NET's `ILookup`, `.get()` on a missing key returns an empty array; use
   * `.has()` to test for a key. Empty -> empty lookup. `key` runs once per element. A
   * recomputation that yields the same keys in the same order, each with the same items, does
   * not notify downstream.
   *
   * @linq ToLookup
   * @linqDiff Returns a `Lookup<K, T>`: a read-only `Map` whose `get(key)` returns `[]` for a missing
   * key, like the `ILookup` indexer. Use `has(key)` for `Contains(key)`.
   * @linqDiff No element-selector overload.
   *
   * @example
   * const tasksByStatus = from(tasks).toLookup((t) => t.status); // tasksByStatus().get('open')
   */
  toLookup<K>(key: KeySelector<T, K>): QueryValue<Lookup<K, T>>;
  /**
   * A `Set` of the elements, or of `key(item)` when a key is given (handy for `has(id)` checks
   * in templates). Duplicates collapse (SameValueZero). Empty -> empty set. `key` runs once per
   * element. A recomputation that yields the same members, in any order, does not notify
   * downstream.
   *
   * @linq ToHashSet
   * @linqDiff Has an extra overload with a key selector (`toSet((u) => u.id)`). .NET's `ToHashSet`
   * does not.
   * @linqDiff The `Set` keeps insertion order. `HashSet<T>` has no defined order.
   *
   * @example
   * const selectedIds = from(selected).toSet((u) => u.id); // selectedIds().has(user.id)
   */
  toSet(): QueryValue<ReadonlySet<T>>;
  toSet<K>(key: KeySelector<T, K>): QueryValue<ReadonlySet<K>>;
}

/** Returned by `orderBy` / `orderByDescending`; adds `thenBy` / `thenByDescending`. */
export interface OrderedQuery<T> extends Query<T> {
  /**
   * Adds an ascending tie-breaker: elements whose earlier keys are equal are sorted by `key`.
   * Stable; never mutates the source. Only available right after `orderBy` /
   * `orderByDescending` (or another `thenBy`). Pipeable form: `sortBy(asc(...), asc(...))`.
   *
   * @category Ordering
   * @linq ThenBy
   * @linqDiff Strings compare culture-aware with the runtime's default locale (`Intl.Collator`; in a
   * browser, the user's language). .NET uses `CultureInfo.CurrentCulture`. Pass a `compare` for
   * ordinal order.
   * @linqDiff Values of different types (a number and a string) are compared with `<` / `>` instead
   * of throwing.
   *
   * @example
   * from(users).orderBy((u) => u.lastName).thenBy((u) => u.firstName);
   */
  thenBy<K>(key: KeySelector<T, K>, compare?: Comparer<K>): OrderedQuery<T>;
  /**
   * Adds a descending tie-breaker: elements whose earlier keys are equal are sorted by `key`,
   * largest first. Stable; never mutates the source. Only available right after `orderBy` /
   * `orderByDescending` (or another `thenBy`). Pipeable form: `sortBy(asc(...), desc(...))`.
   *
   * @category Ordering
   * @linq ThenByDescending
   * @linqDiff Strings compare culture-aware with the runtime's default locale (`Intl.Collator`; in a
   * browser, the user's language). .NET uses `CultureInfo.CurrentCulture`. Pass a `compare` for
   * ordinal order.
   * @linqDiff Values of different types (a number and a string) are compared with `<` / `>` instead
   * of throwing.
   *
   * @example
   * from(products).orderBy((p) => p.category).thenByDescending((p) => p.rating);
   */
  thenByDescending<K>(key: KeySelector<T, K>, compare?: Comparer<K>): OrderedQuery<T>;
}

const EMPTY: readonly never[] = Object.freeze([]);

/**
 * Starts a read-only fluent query. The source can be a plain value, a signal of it, or a
 * resource (`resource()`, `httpResource()`, `rxResource()`) of it, where the value is:
 *
 * - an array: the query runs over its elements;
 * - a `Map`, or a plain object used as a dictionary: the query runs over its entries as
 *   `{ key, value }`, like a .NET `Dictionary` is a sequence of `KeyValuePair`. Objects give
 *   their own enumerable string keys (`Object.entries`), so number keys come back as strings;
 * - a `Set`: the query runs over its members.
 *
 * A signal holding `undefined` or `null` reads as empty. A resource reads as empty while it has
 * no value: before the first load, while loading without a default value, and in the error
 * state (where reading `value()` would throw). A plain value is a constant. An object counts
 * as a resource when its `value` is a signal and it has a `hasValue()` method.
 *
 * Entry objects are reused while their key keeps the same value, so changing one key of a
 * map or object changes one element, and the steps after it see only that change.
 *
 * With `pick`, the query runs over the array that `pick` returns from the source's value, such
 * as the `items` of a `{ items, total }` response. `pick` runs only when there is a value, so the
 * loading and error states still read as empty, and it may return `undefined` / `null` too.
 *
 * With `{ keepPrevious: true }`, a query over a resource keeps the elements it last returned
 * while the resource loads, instead of reading as empty until the new value arrives. `isLoading()` is
 * `true` meanwhile, and `hasValue()` stays `true` once a value has been read. A failed request
 * still reads as empty. Without a loading state (a plain array or signal), the option does
 * nothing.
 *
 * The source is wrapped in a new `computed`, so methods are attached to a signal this library
 * owns, never to the caller's signal. To create array state and query it in one step, use
 * `querySignal()`.
 *
 * @category Sources
 * @linq IEnumerable<T>
 * @linqDiff A `Map` or a plain object is queried as `{ key, value }` entries, like a .NET
 * `Dictionary` is a sequence of `KeyValuePair`. Object keys are strings (`Object.entries`).
 * @linqDiff A resource is read as an empty sequence while it has no value (loading, or failed),
 * and the query carries `isLoading()`, `error()` and `hasValue()`. This is not part of LINQ.
 *
 * @example
 * readonly adults = from(this.users).where((u) => u.age >= 18).orderBy((u) => u.name);
 *
 * @example
 * readonly todos = httpResource<Todo[]>(() => `/api/users/${this.userId()}/todos`);
 * readonly open = from(this.todos).where((t) => !t.completed);
 * readonly shown = from(this.todos, { keepPrevious: true }).where((t) => !t.completed);
 *
 * @example
 * readonly expensive = from(this.prices).where((e) => e.value > 10).select((e) => e.key);
 *
 * @example
 * readonly page = httpResource<{ items: Todo[]; total: number }>(() => '/api/todos');
 * readonly titles = from(this.page, (p) => p.items).select((t) => t.title);
 */
export function from<T>(source: QuerySource<T> | SetSource<T>, options?: FromOptions): Query<T>;
export function from<K, V>(source: MapSource<K, V>, options?: FromOptions): Query<KeyValue<K, V>>;
export function from<R extends Readonly<Record<string, unknown>>>(
  source: RecordSource<R>,
  options?: FromOptions,
): Query<RecordEntry<R>>;
export function from<V, T>(
  source: SourceOf<V>,
  pick: (value: V) => readonly T[] | null | undefined,
  options?: FromOptions,
): Query<T>;
export function from(
  source: unknown,
  pickOrOptions?: ((value: unknown) => unknown) | FromOptions,
  maybeOptions?: FromOptions,
): Query<unknown> {
  const pick = typeof pickOrOptions === 'function' ? pickOrOptions : undefined;
  const options = typeof pickOrOptions === 'function' ? maybeOptions : pickOrOptions;
  const value: () => unknown = isSignal(source)
    ? source
    : isResource(source)
      ? () => (source.hasValue() ? source.value() : undefined)
      : () => source;
  const read = pick
    ? () => {
        const v = value();
        return v === undefined || v === null ? undefined : pick(v);
      }
    : value;
  const toItems = itemsOf();
  const status = isSignal(source)
    ? statusOf(source)
    : isResource(source)
      ? resourceStatus(source)
      : readyStatus();
  if (options?.keepPrevious && status !== readyStatus()) return keepPrevious(read, toItems, status);
  return toQuery(
    computed(() => toItems(read()), { equal: shallowArrayEqual, debugName: 'from' }),
    status,
  );
}

/**
 * `from()` with `keepPrevious`: while the source loads, the query keeps the elements it last
 * read with a value, and `hasValue()` stays `true`. Without a value read yet (the first load, or
 * a load after an error), it reads the source as usual.
 */
function keepPrevious(
  read: () => unknown,
  toItems: (value: unknown) => readonly unknown[],
  status: QueryStatus,
): Query<unknown> {
  let last: readonly unknown[] | undefined;
  const state = computed(() => {
    if (last && status.isLoading()) return { items: last, kept: true };
    const items = toItems(read());
    // Remember only what was read with a value, so a load after an error does not bring it back.
    last = status.isLoading() || !status.hasValue() ? undefined : items;
    return { items, kept: false };
  });
  return toQuery(
    computed(() => state().items, { equal: shallowArrayEqual, debugName: 'from' }),
    {
      isLoading: status.isLoading,
      error: status.error,
      hasValue: computed(() => state().kept || status.hasValue()),
    },
  );
}

function isResource(value: unknown): value is ResourceLike<unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    isSignal((value as Partial<ResourceLike<unknown>>).value) &&
    typeof (value as Partial<ResourceLike<unknown>>).hasValue === 'function'
  );
}

/**
 * Turns a source value into elements. Keeps the `{ key, value }` objects of the previous run
 * and reuses each one while its key has the same value (`Object.is`).
 */
function itemsOf(): (value: unknown) => readonly unknown[] {
  let entries = new Map<unknown, KeyValue<unknown, unknown>>();
  const toEntries = (pairs: Iterable<readonly [unknown, unknown]>) => {
    const next = new Map<unknown, KeyValue<unknown, unknown>>();
    const items: KeyValue<unknown, unknown>[] = [];
    for (const [key, value] of pairs) {
      const previous = entries.get(key);
      const entry = previous && Object.is(previous.value, value) ? previous : { key, value };
      next.set(key, entry);
      items.push(entry);
    }
    entries = next;
    return items;
  };
  return (value) => {
    if (value === undefined || value === null) return EMPTY;
    if (Array.isArray(value)) return value;
    if (value instanceof Map) return toEntries(value);
    if (value instanceof Set) return [...value];
    if (typeof value === 'object') return toEntries(Object.entries(value));
    throw new TypeError(
      `from: expected an array, Map, Set or object, got ${typeof value === 'string' ? 'a string' : typeof value}`,
    );
  };
}

/**
 * Attaches the query methods and `status` to `signal`, which must be a signal this library
 * created. Every step passes the status on; two-source operators merge in the other source's.
 */
export function toQuery<T>(signal: Source<T>, status: QueryStatus = readyStatus()): Query<T> {
  const withOther = (other: unknown) =>
    other === undefined ? status : mergeStatus(status, statusOf(other));
  const next = <R>(operator: ArrayOperator<T, R>, other?: unknown): Query<R> =>
    toQuery(operator(signal), withOther(other));
  const value = (out: Signal<unknown>, other?: unknown): QueryValue<unknown> =>
    Object.assign(out, withOther(other));

  // The casts below bridge the overloaded interface signatures to one implementation each.
  const methods = {
    where: (p: Predicate<T>) => next(op.where(p)),
    select: <R>(s: Selector<T, R>) => next(op.select(s)),
    selectMany: <R>(s: Selector<T, Iterable<R>>) => next(op.selectMany(s)),
    take: (n: ValueOrSignal<number>) => next(op.take<T>(n)),
    skip: (n: ValueOrSignal<number>) => next(op.skip<T>(n)),
    takeLast: (n: ValueOrSignal<number>) => next(op.takeLast<T>(n)),
    skipLast: (n: ValueOrSignal<number>) => next(op.skipLast<T>(n)),
    takeWhile: (p: Predicate<T>) => next(op.takeWhile(p)),
    skipWhile: (p: Predicate<T>) => next(op.skipWhile(p)),
    chunk: (n: ValueOrSignal<number>) => next(op.chunk<T>(n)),
    distinct: () => next(op.distinct<T>()),
    distinctBy: <K>(k: KeySelector<T, K>) => next(op.distinctBy(k)),
    orderBy: <K>(k: KeySelector<T, K>, c?: Comparer<K>) =>
      toOrdered(signal, op.orderBy(k, c)(signal), [asc(k, c)], status),
    orderByDescending: <K>(k: KeySelector<T, K>, c?: Comparer<K>) =>
      toOrdered(signal, op.orderByDescending(k, c)(signal), [desc(k, c)], status),
    reverse: () => next(op.reverse<T>()),
    groupBy: <K>(k: KeySelector<T, K>) => next(op.groupBy(k)),
    countBy: <K>(k: KeySelector<T, K>) => next(op.countBy(k)),
    aggregateBy: <K, A>(
      k: KeySelector<T, K>,
      seed: (key: K) => A,
      fn: (acc: A, item: T) => A,
      options?: { readonly equal?: (a: A, b: A) => boolean },
    ) => next(op.aggregateBy(k, seed, fn, options)),
    concat: (o: Source<T>) => next(op.concat(o), o),
    append: (v: T) => next(op.append(v)),
    prepend: (v: T) => next(op.prepend(v)),
    union: (o: Source<T>) => next(op.union(o), o),
    intersect: (o: Source<T>) => next(op.intersect(o), o),
    except: (o: Source<T>) => next(op.except(o), o),
    unionBy: <K>(o: Source<T>, k: KeySelector<T, K>) => next(op.unionBy(o, k), o),
    intersectBy: <K>(keys: Source<K>, k: KeySelector<T, K>) => next(op.intersectBy(keys, k), keys),
    exceptBy: <K>(keys: Source<K>, k: KeySelector<T, K>) => next(op.exceptBy(keys, k), keys),
    zip: <U, R>(o: Source<U>, s?: (a: T, b: U, i: number) => R) =>
      s ? next(op.zip(o, s), o) : next(op.zip<T, U>(o), o),
    join: <I, K, R>(
      inner: Source<I>,
      ok: KeySelector<T, K>,
      ik: KeySelector<I, K>,
      r: (o: T, i: I) => R,
    ) => next(op.join(inner, ok, ik, r), inner),
    groupJoin: <I, K, R>(
      inner: Source<I>,
      ok: KeySelector<T, K>,
      ik: KeySelector<I, K>,
      r: (o: T, is: readonly I[]) => R,
    ) => next(op.groupJoin(inner, ok, ik, r), inner),
    leftJoin: <I, K, R>(
      inner: Source<I>,
      ok: KeySelector<T, K>,
      ik: KeySelector<I, K>,
      r: (o: T, i: I | undefined) => R,
    ) => next(op.leftJoin(inner, ok, ik, r), inner),
    rightJoin: <I, K, R>(
      inner: Source<I>,
      ok: KeySelector<T, K>,
      ik: KeySelector<I, K>,
      r: (o: T | undefined, i: I) => R,
    ) => next(op.rightJoin(inner, ok, ik, r), inner),

    count: (p?: Predicate<T>) => value(op.count(p)(signal)),
    any: (p?: Predicate<T>) => value(op.any(p)(signal)),
    all: (p: Predicate<T>) => value(op.all(p)(signal)),
    contains: (v: T, e?: EqualityComparer<T>) => value(op.contains(v, e)(signal)),
    sequenceEqual: (o: Source<T>, e?: EqualityComparer<T>) =>
      value(op.sequenceEqual(o, e)(signal), o),
    firstOrDefault: (p?: Predicate<T>, d?: T) => value(op.firstOrDefault(p, d as T)(signal)),
    lastOrDefault: (p?: Predicate<T>, d?: T) => value(op.lastOrDefault(p, d as T)(signal)),
    elementAtOrDefault: (i: ValueOrSignal<number>, d?: T) =>
      value(op.elementAtOrDefault(i, d as T)(signal)),
    singleOrDefault: (p?: Predicate<T>, d?: T) => value(op.singleOrDefault(p, d as T)(signal)),
    sum: (s?: Selector<T, NullableNumber>) => value((s ? op.sum(s) : op.sum())(signal as never)),
    min: (s?: Selector<T, NullableNumber>) => value((s ? op.min(s) : op.min())(signal as never)),
    max: (s?: Selector<T, NullableNumber>) => value((s ? op.max(s) : op.max())(signal as never)),
    average: (s?: Selector<T, NullableNumber>) =>
      value((s ? op.average(s) : op.average())(signal as never)),
    minBy: <K>(k: KeySelector<T, K>, c?: Comparer<K>) => value(op.minBy(k, c)(signal)),
    maxBy: <K>(k: KeySelector<T, K>, c?: Comparer<K>) => value(op.maxBy(k, c)(signal)),
    aggregate: <A>(
      seed: A,
      fn: (acc: A, item: T, index: number) => A,
      options?: ScalarOperatorOptions<A>,
    ) => value(op.aggregate(seed, fn, options)(signal)),
    toMap: <K, V>(k: KeySelector<T, K>, v?: Selector<T, V>) =>
      value((v ? op.toMap(k, v) : op.toMap(k))(signal)),
    toRecord: <K extends string | number, V>(k: KeySelector<T, K>, v?: Selector<T, V>) =>
      value((v ? op.toRecord(k, v) : op.toRecord(k))(signal)),
    toLookup: <K>(k: KeySelector<T, K>) => value(op.toLookup(k)(signal)),
    toSet: <K>(k?: KeySelector<T, K>) => value((k ? op.toSet(k) : op.toSet<T>())(signal)),
  };

  return Object.assign(signal, methods, status) as unknown as Query<T>;
}

/**
 * `thenBy` re-sorts the ORIGINAL (unsorted) source with all keys collected so far,
 * which gives correct LINQ semantics and keeps the sort stable.
 */
function toOrdered<T>(
  unsorted: Source<T>,
  sorted: Source<T>,
  specs: readonly SortSpec<T>[],
  status: QueryStatus,
): OrderedQuery<T> {
  const thenWith = (spec: SortSpec<T>) => {
    const all = [...specs, spec];
    return toOrdered(unsorted, op.sortBy(...all)(unsorted), all, status);
  };
  return Object.assign(toQuery(sorted, status), {
    thenBy: <K>(k: KeySelector<T, K>, c?: Comparer<K>) => thenWith(asc(k, c)),
    thenByDescending: <K>(k: KeySelector<T, K>, c?: Comparer<K>) => thenWith(desc(k, c)),
  });
}
