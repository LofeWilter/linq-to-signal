# linq-to-signal

LINQ-style, chainable, lazy query operators for Angular signals.

**[Documentation](https://lofewilter.github.io/linq-to-signal/)** · [Operators](https://lofewilter.github.io/linq-to-signal/operators) · [Playground](https://lofewilter.github.io/linq-to-signal/playground) · [Differences from .NET](https://lofewilter.github.io/linq-to-signal/differences)

Every step is a cached `computed` with shallow array equality, and every signal you read inside a lambda is tracked automatically.

```bash
npm install linq-to-signal
```

Requires `@angular/core` 20 or newer.

<!-- size:start -->

About 4.5 KB brotli for the whole library (15.1 KB minified); the pipeable operators are tree-shakable.
<!-- size:end -->

## Quick start

```ts
import { Component, signal } from '@angular/core';
import { from } from 'linq-to-signal';

@Component({
  selector: 'app-users',
  template: `
    @for (name of names(); track name) {
      <li>{{ name }}</li>
    }
    <p>{{ count() }} users</p>
  `,
})
export class UsersComponent {
  readonly users = signal<User[]>([]);
  readonly minAge = signal(18);

  readonly adults = from(this.users).where((u) => u.age >= this.minAge());
  readonly names = this.adults
    .orderBy((u) => u.lastName)
    .thenBy((u) => u.firstName)
    .select((u) => u.firstName);
  readonly count = this.adults.count();
}
```

A query **is** a `Signal`. Read it, use it in templates, `computed` and `effect`, or start another query from it.

## Owning the state

`from()` is read-only: use it for state you were given (an input, a resource, another signal). When the component owns the array, create it with `querySignal()`, a `WritableSignal<readonly T[]>` that also has every query method:

```ts
import { querySignal } from 'linq-to-signal';

readonly todos = querySignal<Todo>([]);
readonly open = this.todos.where((t) => !t.done); // read-only

add(todo: Todo) {
  this.todos.push(todo); // new array, never mutates; set() and update() work too
}
```

Only the root is writable. `todos.asReadonly()` returns a read-only query to expose. `from()` also accepts a plain array as a constant.

## Maps, objects and sets

`from()` also queries a `Map` or a plain object as `{ key, value }` entries, like a .NET `Dictionary`, and a `Set` as its members, plain or in a signal or resource. `toRecord` turns a result back into a plain object.

```ts
readonly prices = signal<Record<string, number>>({ apple: 3, pear: 12 });
readonly expensive = from(this.prices).where((e) => e.value > 10).select((e) => e.key); // ['pear']
```

Object keys are strings; a `Map` keeps its key types. Entries are reused while their value is unchanged, so changing one key re-runs only what depends on it.

## Pipeable API (tree-shakable)

```ts
import { pipe, where, select, take } from 'linq-to-signal';

const top10 = pipe(
  users,
  where((u) => u.active),
  select((u) => u.name),
  take(10),
);
```

## Operators

| Category     | Operators                                                                                                                     |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| Filtering    | `where`                                                                                                                       |
| Projection   | `select`, `selectMany`                                                                                                        |
| Partitioning | `take`, `skip`, `takeLast`, `skipLast`, `takeWhile`, `skipWhile`, `chunk`                                                     |
| Elements     | `firstOrDefault`, `lastOrDefault`, `elementAtOrDefault`, `singleOrDefault`                                                    |
| Quantifiers  | `any`, `all`, `contains`, `sequenceEqual`                                                                                     |
| Aggregation  | `count`, `sum`, `min`, `max`, `minBy`, `maxBy`, `average`, `aggregate`                                                        |
| Sets         | `distinct`, `distinctBy`, `concat`, `append`, `prepend`, `union`, `intersect`, `except`, `unionBy`, `intersectBy`, `exceptBy` |
| Ordering     | `orderBy`, `orderByDescending`, `thenBy`, `thenByDescending`, `sortBy`, `reverse`                                             |
| Grouping     | `groupBy`, `countBy`, `aggregateBy`, `join`, `groupJoin`, `leftJoin`, `rightJoin`, `zip`                                      |
| Conversion   | `toMap`, `toRecord`, `toLookup`, `toSet`                                                                                      |

`take`, `skip`, `takeLast`, `skipLast`, `chunk` and `elementAtOrDefault` accept a number or a signal.

Behaviour matches .NET LINQ wherever JavaScript allows it (default ordering, `null` handling, `NaN`, empty sequences). The remaining differences are listed in [Differences from .NET](https://lofewilter.github.io/linq-to-signal/differences).

`where` narrows the element type when given a type guard: `where((u): u is Admin => u.role === 'admin')` returns `Signal<readonly Admin[]>` (replaces LINQ `OfType` / `Cast`).

## Resources and HTTP

`from()` accepts a resource (`resource()`, `httpResource()`, `rxResource()`) or a signal that may hold `undefined` / `null`. It reads an empty array while there is no value: before the first load, while loading, and in the error state, where reading `value()` would throw.

```ts
readonly userId = signal(1);
readonly todos = httpResource<Todo[]>(() => `/api/users/${this.userId()}/todos`);

readonly open = from(this.todos).where((t) => !t.completed); // new request when userId changes
readonly page = httpResource<{ items: Todo[]; total: number }>(() => '/api/todos');
readonly titles = from(this.page, (p) => p.items).select((t) => t.title); // pick the array
readonly withUsers = from(this.users).groupJoin(from(this.todos), (u) => u.id, (t) => t.userId, (u, ts) => ({ u, ts }));
```

The query also carries the resources' status, so a service can expose just the query and a template checks one place. This is not LINQ; it exists because the array alone reads `[]` while loading and on error:

```html
@if (open.isLoading()) { <app-spinner /> }
@else if (open.error()) { <p>Could not load.</p> }
@else { @for (t of open(); track t.id) { … } @empty { <p>No open todos.</p> } }
```

When new parameters load, the resource drops its value, so the list empties until the response arrives. `from(this.todos, { keepPrevious: true })` keeps the last list meanwhile, with `isLoading()` `true` and `hasValue()` still `true`.

## Custom operators

```ts
import { createArrayOperator, pipe } from 'linq-to-signal';

const compact = <T>() =>
  createArrayOperator<T | null | undefined, T>((items) => items.filter((x) => x != null));

pipe(maybeUsers, compact());
```

## Rules

1. Create queries once (class fields), not in templates or getters.
2. Update source signals immutably: `update((xs) => [...xs, x])`, or `push(x)` on a `querySignal`.
3. Keep lambdas pure: no signal writes or side effects.

## License

MIT
