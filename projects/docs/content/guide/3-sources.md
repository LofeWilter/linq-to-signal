# Sources

`from()` starts a query from what you already have: a signal, an input, a resource, a `Map`, an object or a plain array. `querySignal()` creates the state and its query in one step. This page lists every source and what the query reads from it.

## Arrays and signals

Any signal of an array works: `signal()`, `computed()`, `input()`, `linkedSignal()`, `toSignal()`, or another query.

```ts
readonly people = signal<Person[]>([]);
readonly adults = from(this.people).where((p) => p.age >= 18);
```

A signal that may hold `undefined` or `null` reads as an empty array, so `signal<Person[] | undefined>(undefined)` needs no checks. A plain array, `from([1, 2, 3])`, is a constant: the query never changes.

## Owning the state: `querySignal`

`from()` is for state someone else owns: another signal, an input, a resource. It is always read-only. When the component owns the array, create it with `querySignal()` instead. It is a real `WritableSignal<readonly T[]>`, like `signal()` returns, and also has every query method:

```ts
import { querySignal } from 'linq-to-signal';

export class Todos {
  readonly todos = querySignal<Todo>([]);
  readonly open = this.todos.where((t) => !t.done);
  readonly openCount = this.open.count();

  add(todo: Todo) {
    this.todos.push(todo); // sets a new array, never mutates
  }

  clear() {
    this.todos.set([]);
  }
}
```

Only the root is writable: `set`, `update` and `push`. Every operator on it returns a read-only query, so `open.set(...)` does not compile. To expose the state without letting others write to it, use `todos.asReadonly()`, which returns a read-only query.

The split mirrors `signal()` and `computed()`: `querySignal()` owns state, `from()` derives from state you were given. `from()` also accepts a plain array, which it treats as a constant.

## Maps, objects and sets

`from()` also takes a `Map`, a plain object used as a dictionary, or a `Set`, plain or in a signal or resource. Like a .NET `Dictionary` is a sequence of `KeyValuePair`, a map or object is queried as `{ key, value }` entries, and a set as its members:

```ts
readonly prices = signal<Record<string, number>>({ apple: 3, pear: 12 });
readonly stock = signal(new Map<Sku, number>());
readonly tags = signal(new Set<string>());

readonly expensive = from(this.prices).where((e) => e.value > 10).select((e) => e.key);
readonly soldOut = from(this.stock).where((e) => e.value === 0).count();
readonly sortedTags = from(this.tags).orderBy((t) => t);

// And back again: a plain object, or a Map with `toMap`.
readonly cheapPrices = from(this.prices).where((e) => e.value < 10).toRecord((e) => e.key, (e) => e.value);
```

Object keys are strings, as `Object.entries` returns them, so a `Record<number, V>` gives keys like `'1'`. A `Map` keeps its key types. Only `type` aliases and `Record`s count as dictionaries: a value typed with an `interface` is one object, not a dictionary, so `from(user)` does not compile.

Entries are reused while their key keeps the same value. Changing one price changes one entry, so steps that only see the other entries do not run again. As with arrays, replace a map, set or object to change it: `prices.update((p) => ({ ...p, plum: 20 }))`.

## Part of a value: `pick`

When the array sits inside a larger value, such as the `items` of a `{ items, total }` response, give `from()` a second argument that picks it:

```ts
readonly page = signal<{ items: Todo[]; total: number } | undefined>(undefined);
readonly open = from(this.page, (p) => p.items).where((t) => !t.done);
```

`pick` runs only when there is a value. Changing `total` alone does not re-run anything after `from`, since `items` is the same array.

## Resources

`from()` takes a `resource()`, `httpResource()` or `rxResource()` directly. The query reads `[]` until the data arrives and carries the resource's loading state: see [Resources and HTTP](guide/resources).

## Another query

A query is a signal, so `from()` accepts one, for example a query a service exposes. The new query keeps the loading state of the first:

```ts
readonly mine = from(this.store.open).where((t) => t.assignee === this.me());
```

`pipe()` takes array signals only: start it with `from()` for a `Map`, an object, a `Set` or a `pick`, as in `pipe(from(this.prices), where((e) => e.value > 10))`.
