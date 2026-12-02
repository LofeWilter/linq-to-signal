# Getting started

Install the package, write your first query, and learn the three rules that keep queries fast.

## Install

```bash
npm install linq-to-signal
```

The library needs `@angular/core` 20 or newer and has no other dependencies. It works with zoneless and zone-based apps, `OnPush` components and server-side rendering, because it only uses signals.

## Your first query

Start a query with `from()` on any array signal. Each method returns a new signal, so you can keep the steps you need as fields:

```ts
import { Component, signal } from '@angular/core';
import { from } from 'linq-to-signal';

@Component({
  selector: 'app-team',
  template: `
    @for (name of names(); track name) {
      <li>{{ name }}</li>
    }
    <p>{{ count() }} people</p>
  `,
})
export class Team {
  readonly people = signal<Person[]>([]);
  readonly minAge = signal(18);

  readonly adults = from(this.people).where((p) => p.age >= this.minAge());
  readonly names = this.adults
    .orderBy((p) => p.lastName)
    .thenBy((p) => p.firstName)
    .select((p) => p.firstName);
  readonly count = this.adults.count();
}
```

A query **is** a `Signal<readonly T[]>`: call it to read it, use it in templates, pass it to `computed` or `effect`, or start another query from it. Operators that return one value, such as `count` or `firstOrDefault`, return a signal of that value.

`minAge` is read inside the lambda, so changing it re-runs `where` and the steps after it. Changing `people` does the same. Nothing re-runs when you only read the result again.

Next: [Using queries](guide/usage) shows queries in services, inputs, event handlers, `effect` and templates, and [Sources](guide/sources) covers `querySignal`, Maps, objects, Sets and resources.

## Coming from .NET

Names and results match `System.Linq` wherever JavaScript allows it: `Where` is `where`, `OrderBy` is `orderBy`, `ToDictionary` is `toMap`, or `toRecord` for a plain object. Operators that return "no value" return `undefined`, and empty `min` / `max` / `average` return `undefined` instead of throwing. Every operator page says whether it behaves like .NET, and [Differences from .NET](docs/LINQ-DIFFERENCES.md) lists every difference in one place.

## Why queries, not hand-written `computed`

If you write C#, you already know how to write these: the names and results are those of `System.Linq`. One list is searched, counted, grouped and paged:

```ts
readonly visible = from(this.tasks).where((t) => t.title.includes(this.search()));
readonly counts = this.visible.countBy((t) => t.status).toRecord((e) => e.key, (e) => e.value);
readonly byAssignee = this.visible.orderBy((t) => t.assignee).groupBy((t) => t.assignee);
readonly pageItems = this.visible.skip(computed(() => this.page() * 10)).take(10);
```

Each step is cached on its own. Changing the page re-runs `skip` and `take` only, typing in the search box re-runs `where` and the steps after it, and a step whose result did not change does not wake the ones below it. Written by hand with `filter`, `reduce` and `Map`, that is either one `computed` that redoes everything on any change, or a chain of `computed`s with equality checks you maintain yourself.

Queries and `computed` work together: a query is a signal, so a `computed` can read it, and `from()` accepts any signal, including a `computed`.

## Fluent or pipeable

There are two ways to write the same query.

```ts
// Fluent: every operator is a method.
readonly top = from(this.people).where((p) => p.active).select((p) => p.name).take(10);

// Pipeable: import only the operators you use.
readonly top = pipe(this.people, where((p) => p.active), select((p) => p.name), take(10));
```

`from()` includes every operator in your bundle. `pipe()` is tree-shakable: only the operators you import are bundled. Use `from()` in apps where readability matters most, and `pipe()` in libraries or when bundle size matters. The results are identical.

`pipe()` takes array signals only, so start it with `from()` for a resource, a `Map` or an object: `pipe(from(this.todos), where(...))`. Its results have no loading state; use the fluent form when you need `isLoading()` or `error()`.

### Bundle size

<!-- size:start -->

| What your app imports                     | Minified | gzip   | brotli     |
| ----------------------------------------- | -------- | ------ | ---------- |
| Everything (`export *`)                   | 14.7 KB  | 4.8 KB | **4.4 KB** |
| `from()` fluent API, any use              | 13.6 KB  | 4.4 KB | **3.9 KB** |
| `pipe()` with 8 common operators          | 3.5 KB   | 1.5 KB | **1.3 KB** |
| `pipe()` with `where` + `select` + `take` | 0.8 KB   | 0.4 KB | **0.3 KB** |

<!-- size:end -->

## Three rules

1. **Create queries once.** Keep them as class fields or in the constructor, never in a template, getter or method: each call would build a new chain with an empty cache.
2. **Update sources immutably.** Use `people.update((xs) => [...xs, newPerson])`, or `people.push(newPerson)` on a [`querySignal`](guide/sources#owning-the-state-querysignal). Mutating the array in place keeps the same reference, so no step sees a change.
3. **Keep lambdas pure.** Read signals inside them, but never write to a signal or cause side effects: lambdas run whenever a dependency changes, and Angular forbids signal writes inside `computed`.
