# Resources and HTTP

`from()` accepts a resource directly: `resource()`, `httpResource()` and `rxResource()`. This page shows how that works and what to watch for.

## Querying a resource

Pass the resource itself, not its value:

```ts
readonly userId = signal(1);
readonly todos = httpResource<Todo[]>(() => `/api/users/${this.userId()}/todos`);

readonly open = from(this.todos).where((t) => !t.completed);
readonly openCount = this.open.count();
```

When `userId` changes, `httpResource` sends one new request and the query re-runs when the response arrives. Signals read only inside the query's lambdas (a search box, a filter toggle) re-run the query without a new request.

`from()` also accepts a signal that may hold `undefined` or `null`, and reads it as an empty array.

## What the query shows in each state

| Resource state                 | `resource.value()` | The query reads    |
| ------------------------------ | ------------------ | ------------------ |
| Before the first load, idle    | `undefined`        | `[]`               |
| Loading                        | `undefined`        | `[]`               |
| Loaded                         | the array          | the array          |
| Reloading (`reload()`)         | the previous array | the previous array |
| Error                          | throws             | `[]`               |
| Local value (`value.set(...)`) | the new array      | the new array      |

The query never throws because of the resource: reading `value()` in the error state throws, so `from()` checks `hasValue()` first.

When new parameters load, the list goes empty until the response arrives. To keep showing the last list instead, see [Keep the last list while new parameters load](guide/resources#keep-the-last-list-while-new-parameters-load).

## Loading and errors on the query

The query reads `[]` while the resource loads, before the first load and when the request fails, so the array alone cannot tell "no todos" from "still loading" or "failed". The query therefore also carries the resource's status: `isLoading()`, `error()` and `hasValue()`, on every step of the chain and on single values such as `count()`.

```html
@if (open.isLoading()) {
  <app-spinner />
} @else if (open.error()) {
  <p>Could not load the todos.</p>
} @else {
  @for (t of open(); track t.id) {
    <app-todo [todo]="t" />
  } @empty {
    <p>No open todos.</p>
  }
}
```

Without the `error()` check, a failed request shows "No open todos." instead of an error.

| Signal        | `true` / set when                                                      |
| ------------- | ---------------------------------------------------------------------- |
| `isLoading()` | a resource behind the query is loading or reloading                    |
| `error()`     | a resource behind the query failed: its error, else `undefined`        |
| `hasValue()`  | every resource behind the query has a value; always `true` without one |

**Why this exists, when it is not LINQ.** A .NET sequence is either there or not; nothing in LINQ describes loading. It is here because Angular data arrives asynchronously, and without it the status lives in a second place: you keep the resource next to the query only to ask it whether it is loading. That breaks down as soon as the query moves away from the resource:

- **A service owns the resource.** It exposes `readonly open = from(this.todos).where(...)`, and components read `open()`, `open.isLoading()` and `open.error()` from the same field.
- **A child component gets the query as an input.** It can show its own spinner and error without a second input for the resource.
- **Several resources feed one result.** A `join`, `groupJoin`, `concat` or `union` of two resources is loading while either one loads and reports the first error, so the template checks one place.
- **The query starts from part of a response,** `from(page, (p) => p.items)`, or from another query, `from(this.service.open)`. The status follows in both cases.

For a signal, a `querySignal` or a plain array, the status is constant: not loading, no error, has a value. Templates can use the same `@if` whatever the source is. Results of `pipe()` have no status, since pipeable operators are plain functions from signal to signal: start with `from()` when you need it.

## Patterns

### Pick the array from a response

To query a list inside a response such as `{ items: Todo[], total: number }`, give `from()` a second argument that picks the array. `pick` runs only when the resource has a value, so loading and errors still read as `[]`:

```ts
readonly page = httpResource<{ items: Todo[]; total: number }>(() => `/api/todos?page=${this.pageNo()}`);
readonly open = from(this.page, (p) => p.items).where((t) => !t.completed);
readonly total = computed(() => (this.page.hasValue() ? this.page.value().total : 0));
```

Without `pick`, `from(this.page)` queries the response object itself, like any plain object: its fields become the entries `{ key: 'items', … }` and `{ key: 'total', … }`. If the response type is an `interface`, it does not compile at all.

For the total next to the list, and loading and error states in the template, see [Using queries](guide/usage#a-response-with-items-and-a-total).

### Keep the last list while new parameters load

When `userId` changes, the resource drops its old value until the new response arrives, so the query reads `[]` in between. With `keepPrevious`, the query keeps the list it last showed until the new one is there:

```ts
readonly todos = httpResource<Todo[]>(() => `/api/users/${this.userId()}/todos`);
readonly open = from(this.todos, { keepPrevious: true }).where((t) => !t.completed);

// with pick
readonly items = from(this.page, (p) => p.items, { keepPrevious: true });
```

Every step after `from()` keeps its result too, so `count()` or `groupBy` do not drop to 0 and back. `isLoading()` is `true` the whole time, and `hasValue()` stays `true` once a list has been shown. That lets the template show a full spinner on the first load only, and dim the list on later loads:

```html
@if (!open.hasValue()) {
  <app-spinner />
} @else {
  <ul [class.dimmed]="open.isLoading()">
    @for (t of open(); track t.id) {
      <li>{{ t.title }}</li>
    }
  </ul>
}
```

What the user sees when `userId` changes:

| Template                                       | Without `keepPrevious`                                      | With `keepPrevious`                               |
| ---------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------- |
| Checks `isLoading()` first                     | Spinner, then the new list                                  | Spinner, then the new list (the same)             |
| Shows the list while loading                   | The list empties, then the new list appears                 | The old list stays, then swaps to the new one     |
| `hasValue()` spinner and `isLoading()` dimming | Full spinner on every change, as `hasValue()` turns `false` | Full spinner on the first load only, then dimming |

So the template decides the UI: check `isLoading()` first for a loader on every load, or use the option to keep the list in place while it refreshes.

- **A failed request** still reads as `[]`, with `error()` set, so the old list never shows next to an error about the new one. The next load after an error starts from `[]` again.
- **`reload()`** keeps the list with or without the option, since the resource keeps its value then.
- **A `defaultValue`** is not shown while new parameters load: the last list is. With a default, the resource's `hasValue()` is `true` from the start, so `!open.hasValue()` never shows the first-load spinner: check `open.isLoading() && open().length === 0` instead.
- **Sources without a loading state** (a plain array, a signal, a `querySignal`) are not affected.

The option is off by default because the kept list belongs to the previous parameters. That is what you want for a search, a filter or a page, and not for "open customer 42", where the previous customer's data must not show under the new name.

**Why this is on `from()`, when it is not LINQ.** Like `isLoading()`, it describes how the source is read, not a step of the query, so it sits where the source is named and does not add a method to every query.

### Create the resource in an injection context

A resource must be created where `inject()` works: a field initializer or the constructor. `from()` itself needs no injection context. Never create a resource or a query inside a method, a `computed` or a template: each call sends a new request and builds a new chain.

You can write the resource inline, `from(httpResource<Todo[]>(() => url))`, in a field initializer. The query still has `isLoading()` and `error()`, but you lose the handle for `reload()` and `value.set()`, so keep the resource in its own field when you need those.

### Default values

With `defaultValue`, the resource reads the default instead of `undefined` while it loads, so the query shows the default then (or the last list, with `keepPrevious`). In the error state `hasValue()` is `false` and the query still reads `[]`.

### Streaming resources

A resource with a `stream` loader, or an `rxResource` whose observable emits several times, updates its value on every emission. The query re-runs once per emission.

## Known restrictions

### reload() re-runs the whole chain

The server returns new objects on every request, so after `reload()` each step sees a changed array, even when the data is the same. Every step re-runs once. This is expected; keep it in mind for very large lists.

### A failing second source in a join

A resource used as the second source of `groupJoin`, `join`, `leftJoin`, `union` or another two-source operator goes through `from()` too. If it fails, it reads as `[]`:

```ts
readonly users = httpResource<User[]>(() => '/api/users');
readonly allTodos = httpResource<Todo[]>(() => '/api/todos');

readonly board = from(this.users).groupJoin(
  from(this.allTodos),
  (u) => u.id,
  (t) => t.userId,
  (u, todos) => ({ name: u.name, open: todos.length }),
);
```

If `allTodos` fails, every user shows 0 open todos, and `leftJoin` passes `undefined` for every partner. The result is still marked: `board.error()` is the failure and `board.hasValue()` is `false`, so check them before showing it.
