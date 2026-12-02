# Changelog

All notable changes to this project are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [1.1.0]

### Added

- `from(source, { keepPrevious: true })` and `from(source, pick, { keepPrevious: true })`: while a resource source loads new parameters, the query keeps the elements it last returned instead of reading `[]`, and `hasValue()` stays `true`. `isLoading()` is `true` meanwhile; a failed request still reads `[]`. No effect on sources without a loading state. New public type `FromOptions`.

## [1.0.0] - 2026-12-02

### Added

- `querySignal()`: writable array state with every query method, plus `push`. New public types `WritableQuery<T>` and `QuerySignalOptions`.
- `from()` accepts a `Map`, a `Set` or a plain object (as `{ key, value }` entries), plain values, and `from(source, pick)` to query an array inside a source's value.
- `isLoading()`, `error()` and `hasValue()` on every query and single value from `from()`, from the resources behind it. New public types `QueryStatus` and `QueryValue<T>`.
- `toRecord`: a plain object by key (LINQ `ToDictionary`); throws on a duplicate key.
- Core: `from` (fluent API; also accepts a resource or a signal holding `undefined` / `null`, read as `[]` while there is no value or in the error state; new public types `ResourceLike<T>` and `QuerySource<T>`), `pipe` (pipeable API), `createArrayOperator`, `createScalarOperator`, `unwrap`, `shallowArrayEqual` (with optional `itemEqual`), `defaultCompare`, `asc`, `desc`.
- Operators: `where`, `select`, `selectMany`, `take`, `skip`, `takeWhile`, `skipWhile`, `firstOrDefault`, `lastOrDefault`, `any`, `all`, `contains`, `count`, `sum`, `min`, `max`, `average`, `aggregate`, `distinct`, `distinctBy`, `orderBy`, `orderByDescending`, `thenBy`, `thenByDescending`, `sortBy`, `groupBy`, `concat`, `union`, `intersect`, `except`, `zip`, `join`.
- `sum`, `min`, `max` and `average` behave like .NET's `Nullable<T>` overloads: `null` / `undefined` are skipped, no values gives `0` (`sum`) or `undefined`. `min` returns `NaN` if any value is `NaN`; `max` ignores `NaN` unless every value is `NaN`. Other non-number values throw a `TypeError`.
- `defaultCompare` follows .NET's `Comparer<T>.Default`: `null` / `undefined` sort first, `NaN` is the smallest number, strings compare culture-aware (`Intl.Collator`).
- `join` never matches `null` / `undefined` keys, as in .NET.
- `groupBy` and tuple-form `zip` compare their results structurally, so an unchanged result does not notify downstream. `groupBy` groups are iterable, like `IGrouping`.
- `where` type-guard overload: `where((x): x is S => ...)` narrows the element type to `S` (LINQ `OfType` / `Cast`). New public type `TypeGuard<T, S>`.
- `minBy`, `maxBy`: the element with the smallest / largest key; `null` / `undefined` keys are skipped, the first element wins on ties.
- `reverse`: the elements in reverse order, without mutating the source.
- `takeLast`, `skipLast`: the last `n` elements / all but the last `n`; `count` may be a signal.
- `chunk`: splits the sequence into arrays of `size` elements (`size` may be a signal; throws a `RangeError` unless it is an integer `>= 1`). Unchanged chunks do not notify downstream.
- `elementAtOrDefault`: the element at an index (may be a signal), or a default when out of range. A negative index is out of range, as in .NET.
- `singleOrDefault`: the only (matching) element, or a default when there is none; throws when two or more match.
- `sequenceEqual`: `true` when two sequences have the same elements in the same order (SameValueZero by default, or a custom comparer). Reacts to both.
- `append`, `prepend`: add a plain value to the end / start of the sequence.
- `unionBy`, `intersectBy`, `exceptBy`: set operators by key. As in .NET, `unionBy` takes a second sequence of elements, `intersectBy` and `exceptBy` a sequence of keys. Reacts to both.
- `groupJoin`: one result per outer element with all matching inner elements (`[]` when none; `null` / `undefined` keys never match). Reacts to both.
- `leftJoin`, `rightJoin`: outer joins (.NET 10); the side without a match is passed as `undefined`, and `null` / `undefined` keys never match. Reacts to both.
- `countBy`: `{ key, value }` (the count) per distinct key, in order of first occurrence; returns an array so it chains. Unchanged counts do not notify downstream.
- `aggregateBy`: folds the elements of each key into `{ key, value }`, starting each key from a seed factory. Compares values with `options.equal` (default `Object.is`). New public type `KeyValue<K, V>` (also the result of `countBy`).
- `toMap` (LINQ `ToDictionary`): a `ReadonlyMap` by key, optionally with a value selector; throws on a duplicate key. Unchanged entries (same order) do not notify downstream.
- `toLookup`: the `groupBy` grouping as a `Lookup<K, T>` (a read-only `Map` whose `get` returns `[]` for a missing key, like `ILookup`). An unchanged grouping does not notify downstream. New public type `Lookup<K, T>`.
- `toSet` (LINQ `ToHashSet`): a `ReadonlySet` of the elements or of their keys. Unchanged members (in any order) do not notify downstream.
- Every operator's JSDoc names its .NET counterpart (`@linq`) and each difference from it (`@linqDiff`), so IDE hovers show them. The fluent `Query` methods carry the same docs, generated by `npm run docs`, which also generates `docs/LINQ-DIFFERENCES.md`.
