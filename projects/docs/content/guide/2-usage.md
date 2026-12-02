# Using queries

A query is a signal, so it goes wherever a signal goes: a service, an input, `computed`, `linkedSignal`, `effect`, RxJS interop and the template. Build queries once, as fields, and read them everywhere else. Every example on this page is part of real classes that the site build type-checks, templates included.

The examples use this data:

```ts
type Status = 'open' | 'review' | 'done';

interface Task {
  readonly id: number;
  readonly title: string;
  readonly status: Status;
  readonly assignee: string;
}

export class TaskBoard {
  readonly tasks = querySignal<Task>([]);
  readonly search = signal('');

  readonly visible = this.tasks.where((t) =>
    t.title.toLowerCase().includes(this.search().toLowerCase()),
  );
}
```

## In the component

### In a service

Keep the resource and the queries in a service, and expose only the queries. Components read the data and its loading state from the same field:

```ts
@Injectable({ providedIn: 'root' })
export class TaskStore {
  private readonly response = httpResource<Task[]>(() => '/api/tasks');

  readonly tasks = from(this.response);
  readonly open = this.tasks.where((t) => t.status !== 'done');
  readonly openCount = this.open.count();

  reload(): void {
    this.response.reload();
  }
}
```

```ts
readonly store = inject(TaskStore);
```

```html
@if (store.open.isLoading()) {
  <p>Loading…</p>
} @else {
  <p>{{ store.openCount() }} open</p>
}
```

Every component that injects `TaskStore` shares the same cached queries: `open` runs once per response, not once per component.

### From an input

An input is a signal, so a query can start from it. The query re-runs when the parent passes a new array or a new `status`:

```ts
@Component({ selector: 'app-task-list', template: `...` })
export class TaskList {
  readonly tasks = input.required<readonly Task[]>();
  readonly status = input<Status>('open');

  readonly shown = from(this.tasks).where((t) => t.status === this.status());
}
```

### In event handlers

Call a query to read its current result, like any signal. A handler can act on exactly what the user sees:

```ts
readonly selected = signal<readonly number[]>([]);
readonly selectedIds = from(this.selected).toSet();
readonly selectedTasks = this.tasks.where((t) => this.selectedIds().has(t.id));
readonly archived = signal<readonly Task[]>([]);

toggle(id: number): void {
  this.selected.update((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
}

archiveSelected(): void {
  const chosen = this.selectedTasks();
  this.archived.update((xs) => [...xs, ...chosen]);
  this.tasks.update((xs) => xs.filter((t) => !chosen.includes(t)));
  this.selected.set([]);
}
```

### In `computed` and `linkedSignal`

Combine query results with other state in a `computed`. Read the query; do not create one inside:

```ts
readonly saving = signal(false);
readonly selectedCount = this.selectedTasks.count();
readonly canArchive = computed(() => this.selectedCount() > 0 && !this.saving());
```

A `linkedSignal` keeps a choice valid when the list changes. Here the active task stays the same while it is still visible, and moves to the first visible task otherwise:

```ts
readonly activeId = linkedSignal<readonly Task[], number | undefined>({
  source: this.visible,
  computation: (list, previous) =>
    list.some((t) => t.id === previous?.value) ? previous?.value : list[0]?.id,
});
```

### In `effect`

Side effects belong in `effect`, never in a query's lambdas. An effect re-runs when a result it reads changes:

```ts
private readonly title = inject(Title);

constructor() {
  effect(() => this.title.setTitle(`${this.store.openCount()} open tasks`));
  effect(() => {
    const error = this.store.open.error();
    if (error) console.error('Could not load the tasks', error);
  });
}
```

### With RxJS

`toObservable` turns a query into an observable, and `toSignal` turns an observable into a signal that `from()` accepts:

```ts
readonly openCount$ = toObservable(this.store.openCount);

readonly live = toSignal(inject(TaskSocket).tasks$, { initialValue: [] });
readonly liveOpen = from(this.live).where((t) => t.status !== 'done');
```

## In the template

Templates cannot hold arrow functions, and a query created in the template would start over with an empty cache on every change detection. Build the query in the class and read it in the template.

### Lists

A query is a signal of an array, so `@for` reads it directly:

```html
<input [value]="search()" (input)="search.set($any($event.target).value)" />

<ul>
  @for (t of visible(); track t.id) {
    <li>{{ t.title }}</li>
  } @empty {
    <li>No tasks match "{{ search() }}"</li>
  }
</ul>
```

Typing in the search box re-runs `where` only. Nothing re-runs when the template reads `visible()` again.

### Single values

Operators such as `count` and `firstOrDefault` return a plain signal of one value:

```ts
readonly visibleCount = this.visible.count();
readonly next = this.visible.firstOrDefault((t) => t.status === 'open');
```

```html
<p>{{ visibleCount() }} of {{ tasks().length }} tasks</p>
@if (next(); as t) {
  <p>Next up: {{ t.title }}</p>
}
```

### Reading by key

To read results by key in the template, finish the query with a conversion operator:

| You want                          | Use        | In the template                             |
| --------------------------------- | ---------- | ------------------------------------------- |
| A value per key, as an object     | `toRecord` | `counts().open ?? 0`                        |
| One element per key, any key type | `toMap`    | `byId().get(id)?.title`                     |
| All elements per key              | `toLookup` | `byStatus().get('open')`, never `undefined` |
| Membership                        | `toSet`    | `selectedIds().has(t.id)`                   |

Counts per status, read by name:

```ts
readonly counts = this.visible
  .countBy((t) => t.status)
  .toRecord((e) => e.key, (e) => e.value);
```

```html
<p>
  {{ counts().open ?? 0 }} open · {{ counts().review ?? 0 }} in review ·
  {{ counts().done ?? 0 }} done
</p>
```

`counts` is typed with the `Status` keys, so a typo such as `counts().opne` does not compile. Each key is optional, because a status may not occur in the data: hence `?? 0`.

Columns per status, with `toLookup`. Its `get` returns an empty array for a missing key, so the template needs no checks:

```ts
readonly statuses: readonly Status[] = ['open', 'review', 'done'];
readonly byStatus = this.visible.toLookup((t) => t.status);
```

```html
@for (status of statuses; track status) {
  <h3>{{ status }} ({{ byStatus().get(status).length }})</h3>
  @for (t of byStatus().get(status); track t.id) {
    <p>{{ t.title }}</p>
  }
}
```

Lookups by id and selection, with `toMap` and `toSet`:

```ts
readonly selected = signal<readonly number[]>([]);
readonly pinnedId = signal(1);

readonly byId = this.tasks.toMap((t) => t.id);
readonly selectedIds = from(this.selected).toSet();
```

```html
<p>Pinned: {{ byId().get(pinnedId())?.title ?? 'none' }}</p>
<li [class.selected]="selectedIds().has(t.id)">{{ t.title }}</li>
```

Each of these builds its object once per change of its source, not once per read: a template can call `byId().get(...)` in every row.

### Sections

`groupBy` gives one group per key, with `key` and `items`:

```ts
readonly byAssignee = this.visible.orderBy((t) => t.assignee).groupBy((t) => t.assignee);
```

```html
@for (g of byAssignee(); track g.key) {
  <h3>{{ g.key }} · {{ g.items.length }}</h3>
  @for (t of g.items; track t.id) {
    <p>{{ t.title }}</p>
  }
}
```

### Maps and objects

`from()` reads a `Map` or a plain object as `{ key, value }` entries, so it can replace the `keyvalue` pipe. The pipe sorts by key and runs on every change detection; a query keeps the order you choose and runs only when the object changes:

```ts
readonly prices = signal({ apple: 3, pear: 12, fig: 7 });
readonly priceList = from(this.prices).orderBy((e) => e.value);
```

```html
@for (e of priceList(); track e.key) {
  <p>{{ e.key }}: {{ e.value }}</p>
}
<p>Apples cost {{ prices().apple }}</p>
```

### Paging

`skip` and `take` accept a signal, so a page number drives them:

```ts
readonly pageSize = 10;
readonly page = signal(0);

readonly pageItems = this.visible
  .skip(computed(() => this.page() * this.pageSize))
  .take(this.pageSize);
readonly pageCount = computed(() => Math.max(1, Math.ceil(this.visibleCount() / this.pageSize)));
```

```html
@for (t of pageItems(); track t.id) {
  <p>{{ t.title }}</p>
}
<button [disabled]="page() === 0" (click)="page.set(page() - 1)">Previous</button>
Page {{ page() + 1 }} of {{ pageCount() }}
<button [disabled]="page() + 1 >= pageCount()" (click)="page.set(page() + 1)">Next</button>
```

Changing the page re-runs `skip` and `take`, not `where`.

### A response with items and a total

When the server returns `{ items, total }`, give `from()` a second argument that picks the array. The query reads `[]` while the response loads and when the request fails, so there is nothing to check:

```ts
readonly response = httpResource<TaskPage>(() => `/api/tasks?page=${this.page()}`);

readonly serverOpen = from(this.response, (r) => r.items).where((t) => t.status !== 'done');
readonly serverOpenCount = this.serverOpen.count();
readonly serverTotal = computed(() => (this.response.hasValue() ? this.response.value().total : 0));
```

```html
@if (serverOpen.isLoading()) {
  <p>Loading…</p>
} @else if (serverOpen.error()) {
  <p>Could not load the tasks.</p>
} @else {
  @for (t of serverOpen(); track t.id) {
    <p>{{ t.title }}</p>
  }
  <p>{{ serverOpenCount() }} open on this page, {{ serverTotal() }} tasks in all</p>
}
```

`isLoading()` and `error()` come from the resource behind the query: see [Loading and errors on the query](guide/resources#loading-and-errors-on-the-query).

The two counts answer different questions: `serverOpenCount` is what the filtered list holds, `total` is what the server says exists.

To show only part of each item, project with `select`, and read the total next to it:

```ts
readonly titles = from(this.response, (r) => r.items).select((t) => t.title);
```

```html
<p>{{ serverTotal() }} tasks</p>
@for (title of titles(); track $index) {
  <p>{{ title }}</p>
}
```

When the page changes, the resource drops the old response until the new one arrives, so the list empties in between. To keep the last page on screen, dimmed, while the next one loads, pass `keepPrevious`:

```ts
readonly pageTasks = from(this.response, (r) => r.items, { keepPrevious: true });
```

```html
@if (!pageTasks.hasValue()) {
  <p>Loading…</p>
} @else {
  <ul [class.dimmed]="pageTasks.isLoading()">
    @for (t of pageTasks(); track t.id) {
      <li>{{ t.title }}</li>
    }
  </ul>
}
```

`hasValue()` is `false` only before the first page arrives, so the full loader shows once. [Keep the last list while new parameters load](guide/resources#keep-the-last-list-while-new-parameters-load) explains when to use it.

### One view model

To read several results under one name, combine them in a `computed` and give it a name with `@let`:

```ts
readonly view = computed(() => ({
  items: this.pageItems(),
  count: this.visibleCount(),
  counts: this.counts(),
}));
```

```html
@let v = view();
<p>{{ v.count }} tasks, {{ v.counts.open ?? 0 }} open</p>
@for (t of v.items; track t.id) {
  <p>{{ t.title }}</p>
}
```

The queries inside stay cached; `view` only builds the small object again when one of them changes.

## Mistakes to avoid

- **Creating a query in the template**, such as `{{ serverOpen.count()() }}`. Each change detection would build a new `count` with an empty cache. Keep `serverOpenCount = this.serverOpen.count()` as a field.
- **Creating a query inside `computed`**, such as `computed(() => from(this.tasks).count()())`. Same problem: keep the query as a field and read it in the `computed`.
- **Mutating the source**, such as `this.tasks().push(t)`. The array keeps its reference, so no query sees the change. Use `this.tasks.push(t)` on a `querySignal`, or `update((xs) => [...xs, t])`.
