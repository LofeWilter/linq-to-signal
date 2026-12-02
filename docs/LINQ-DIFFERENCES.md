# Differences from .NET LINQ

linq-to-signal is meant to read like `System.Linq` (.NET 10): same names, and the same result for the same input wherever .NET returns a value. This page lists what is left: things JavaScript or signals cannot express, and the few places where this library is more permissive. Operators not mentioned behave the same.

## Everywhere

| Topic                                               | .NET LINQ                                                                                                                    | linq-to-signal                                                                                                                                                                                                                                                                                                                                                                                |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Execution                                           | Deferred and streaming. Every enumeration re-runs the query, and a chain short-circuits: `Select(f).First()` calls `f` once. | Every step is a cached `computed` that builds a full array. Reading twice does not re-run anything, but there is no streaming between steps: `select(f).firstOrDefault()` calls `f` for every element.                                                                                                                                                                                        |
| Equality                                            | `EqualityComparer<T>.Default`, so types can define value equality (records, structs, anonymous types, `Equals` overrides).   | SameValueZero, like `Set` and `includes`. Primitives compare by value (`NaN` equals `NaN`, `0` equals `-0`). Objects always compare by reference.                                                                                                                                                                                                                                             |
| Custom equality                                     | Most set operators take an `IEqualityComparer<T>`.                                                                           | Only `contains` and `sequenceEqual` take a comparer. Elsewhere use a `*By` operator (`distinctBy`, `unionBy`, ...) with a primitive key.                                                                                                                                                                                                                                                      |
| "No value"                                          | `default(T)`: `null` for references, `0` / `false` for value types.                                                          | Always `undefined`, typed `T \| undefined`. JavaScript has no runtime type to build `default(T)` from. This is the same contract as `T?` with nullable reference types.                                                                                                                                                                                                                       |
| Empty `min` / `max` / `average` / `minBy` / `maxBy` | Throw `InvalidOperationException` for non-nullable value types.                                                              | Return `undefined`, like .NET's `Nullable<T>` overloads (`new int?[0].Min()` is `null`). Throwing would break templates, because a list is empty while it loads. `null` / `undefined` values are skipped, as in those overloads.                                                                                                                                                              |
| Default comparer                                    | `Comparer<T>.Default`.                                                                                                       | `defaultCompare`, with the same order: `null` and `undefined` are the smallest values, `NaN` is smaller than every other number, strings compare culture-aware. Both sorts are stable. The remaining differences are listed under Ordering below.                                                                                                                                             |
| Errors                                              | Thrown during enumeration, or eagerly for invalid arguments (for example `Chunk(0)`).                                        | Thrown when the signal is **read**. Angular keeps the error and rethrows it on every read until a dependency changes. Plain `Error`, `RangeError` and `TypeError` instead of `InvalidOperationException` / `ArgumentException`.                                                                                                                                                               |
| Reactive arguments                                  | Plain values.                                                                                                                | `take`, `skip`, `takeLast`, `skipLast`, `chunk` and `elementAtOrDefault` also accept a signal. Signals read inside lambdas are tracked.                                                                                                                                                                                                                                                       |
| Dictionaries and sets                               | `Dictionary<K, V>` is a sequence of `KeyValuePair<K, V>`; `HashSet<T>` is a sequence of `T`.                                 | `from()` queries a `Map` or a plain object as `{ key, value }` entries and a `Set` as its members. Object keys are strings (`Object.entries`), in JavaScript key order: integer-like keys first, ascending, then insertion order. A `Map` keeps key types and insertion order. Replace a `Map`, `Set` or object to change it; mutating it in place is not seen.                               |
| Loading and errors                                  | Not part of LINQ: a sequence is either there or not.                                                                         | Added for Angular resources: every query from `from()` has `isLoading()`, `error()` and `hasValue()`, which follow the resources behind it, so the status does not have to be read from the resource separately. `from(source, { keepPrevious: true })` keeps the last elements while a resource loads new parameters. See "Loading and errors on the query" in the Resources and HTTP guide. |

<!-- Everything below up to "Not provided" is generated from the `@linqDiff` tags in the operators JSDoc. -->

## Projection

### `selectMany`

- No result-selector overload. Chain `select` instead.

### `zip`

- Without a selector the result is a `[first, second]` array, not a value tuple with `.First` / `.Second`. Destructure it: `([name, score]) => ...`.
- The selector also receives the index.
- No three-sequence overload.

## Ordering

### `orderBy`, `orderByDescending`, `thenBy`, `thenByDescending`, `sortBy`

- Strings compare culture-aware with the runtime's default locale (`Intl.Collator`; in a browser, the user's language). .NET uses `CultureInfo.CurrentCulture`. Pass a `compare` for ordinal order.
- Values of different types (a number and a string) are compared with `<` / `>` instead of throwing.

## Elements

### `firstOrDefault`, `lastOrDefault`, `singleOrDefault`

- There is no overload that takes only a default value: pass `undefined` as the predicate, for example `firstOrDefault(undefined, fallback)`.

### `elementAtOrDefault`

- Takes an optional default value. .NET has no such overload.
- Fractional indexes are truncated and `NaN` means `0`. There is no `^1` (from the end) form: use `lastOrDefault` or `takeLast`.

## Aggregation

### `sum`

- No overflow check: JavaScript numbers are doubles. .NET throws `OverflowException` for `int`, `long` and `decimal`.

### `min`, `max`

- Numbers only. .NET's generic `Min` / `Max` also work on any `IComparable` (strings, dates): use `minBy` / `maxBy` for those.

### `minBy`, `maxBy`

- Strings compare culture-aware with the runtime's default locale (`Intl.Collator`; in a browser, the user's language). .NET uses `CultureInfo.CurrentCulture`. Pass a `compare` for ordinal order.
- Values of different types (a number and a string) are compared with `<` / `>` instead of throwing.

### `aggregate`

- Always takes a seed. The overloads without a seed or with a result selector are not provided: chain `select`.
- The accumulator also receives the index.

## Grouping

### `groupBy`

- Each group is iterable and has a `key`, like `IGrouping<K, T>`. It also exposes its items as `items`.
- No element-selector or result-selector overloads. Chain `select` instead.

### `countBy`

- The result elements are `{ key, value }`, the camelCase shape of `KeyValuePair` (`.Key` / `.Value`).
- Keys keep their order of first occurrence. .NET does not document an order.
- `null` / `undefined` keys work. .NET stores the results in a `Dictionary`, which rejects `null` keys.

### `aggregateBy`

- The result elements are `{ key, value }`, the camelCase shape of `KeyValuePair` (`.Key` / `.Value`).
- Keys keep their order of first occurrence. .NET does not document an order.
- `null` / `undefined` keys work. .NET stores the results in a `Dictionary`, which rejects `null` keys.
- Only takes a seed **factory** (`seedSelector`). .NET also has an overload that takes a seed value.

## Joins

### `leftJoin`, `rightJoin`

- The missing side is `undefined`. For reference types that is .NET's `null`; for value types .NET would pass `default(T)` (`0`, `false`). It is ambiguous if a sequence itself contains `undefined`.

## Conversion

### `toMap` (LINQ `ToDictionary`)

- Returns a `ReadonlyMap` that keeps insertion order. The order of a .NET `Dictionary` is not guaranteed.
- `null` / `undefined` keys work. .NET throws `ArgumentNullException`.

### `toRecord` (LINQ `ToDictionary`)

- Returns a plain object, so keys are strings: a number key `1` is stored as `'1'`, and `1` and `'1'` count as duplicates. Use `toMap` to keep key types.
- Keys iterate in JavaScript object order: integer-like keys first, ascending, then the others in insertion order. The order of a .NET `Dictionary` is not guaranteed.

### `toLookup`

- Returns a `Lookup<K, T>`: a read-only `Map` whose `get(key)` returns `[]` for a missing key, like the `ILookup` indexer. Use `has(key)` for `Contains(key)`.
- No element-selector overload.

### `toSet` (LINQ `ToHashSet`)

- Has an extra overload with a key selector (`toSet((u) => u.id)`). .NET's `ToHashSet` does not.
- The `Set` keeps insertion order. `HashSet<T>` has no defined order.

## Not provided

| LINQ                                                                                      | Use instead                                                                |
| ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `First`, `Last`, `Single`, `ElementAt` (throwing)                                         | The `OrDefault` forms, which return `undefined`.                           |
| `ToList`, `ToArray`, `AsEnumerable`                                                       | A query already **is** a `Signal<readonly T[]>`. Copy with `[...query()]`. |
| `OfType`, `Cast`                                                                          | `where` with a type guard: `where((x): x is Admin => ...)`.                |
| `Order`, `OrderDescending`                                                                | `orderBy((x) => x)`.                                                       |
| `Index`                                                                                   | `select((item, i) => ...)`.                                                |
| `LongCount`                                                                               | `count`.                                                                   |
| `Range`, `Repeat`, `Empty`                                                                | Plain arrays: `signal([...])`.                                             |
| `ToDictionary` as a plain object                                                          | `Object.fromEntries(toMap(...)())`.                                        |
| `Take(Range)`, `ElementAt(Index)`                                                         | `skip` + `take`, `takeLast`, `lastOrDefault`.                              |
| Overloads taking an `IEqualityComparer` (`Distinct`, `Union`, `GroupBy`, `ToLookup`, ...) | The `*By` operators with a primitive key.                                  |
