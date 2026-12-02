import {
  Component,
  Injectable,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { httpResource } from '@angular/common/http';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { Subject } from 'rxjs';
import type { Observable } from 'rxjs';
import { from, querySignal } from 'linq-to-signal';

/*
 * The examples of the "Using queries" guide page, as real classes. They are not used by the site:
 * they exist so that `ng build docs` type-checks every example the guide shows, templates
 * included (strict templates). Keep them in sync with content/guide/3-usage.md.
 */

type Status = 'open' | 'review' | 'done';

interface Task {
  readonly id: number;
  readonly title: string;
  readonly status: Status;
  readonly assignee: string;
}

interface TaskPage {
  readonly items: readonly Task[];
  readonly total: number;
}

// In a service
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

// With RxJS
@Injectable({ providedIn: 'root' })
export class TaskSocket {
  readonly tasks$: Observable<readonly Task[]> = new Subject<readonly Task[]>();
}

// From an input
@Component({
  selector: 'docs-example-task-list',
  template: `
    <ul>
      @for (t of shown(); track t.id) {
        <li>{{ t.title }}</li>
      }
    </ul>
  `,
})
export class TaskList {
  readonly tasks = input.required<readonly Task[]>();
  readonly status = input<Status>('open');

  readonly shown = from(this.tasks).where((t) => t.status === this.status());
}

@Component({
  selector: 'docs-example-tasks',
  template: `
    <!-- In a service -->
    @if (store.open.isLoading()) {
      <p>Loading…</p>
    } @else {
      <p>{{ store.openCount() }} open</p>
    }

    <!-- In event handlers, computed and linkedSignal -->
    <button [disabled]="!canArchive()" (click)="archiveSelected()">Archive</button>
    @for (t of visible(); track t.id) {
      <li [class.active]="t.id === activeId()" (click)="toggle(t.id)">{{ t.title }}</li>
    }

    <input [value]="search()" (input)="search.set($any($event.target).value)" />

    <!-- Lists -->
    <ul>
      @for (t of visible(); track t.id) {
        <li [class.selected]="selectedIds().has(t.id)">{{ t.title }}</li>
      } @empty {
        <li>No tasks match "{{ search() }}"</li>
      }
    </ul>

    <!-- Single values -->
    <p>{{ visibleCount() }} of {{ tasks().length }} tasks</p>
    @if (next(); as t) {
      <p>Next up: {{ t.title }}</p>
    }

    <!-- By key -->
    <p>
      {{ counts().open ?? 0 }} open · {{ counts().review ?? 0 }} in review ·
      {{ counts().done ?? 0 }} done
    </p>
    @for (status of statuses; track status) {
      <h3>{{ status }} ({{ byStatus().get(status).length }})</h3>
      @for (t of byStatus().get(status); track t.id) {
        <p>{{ t.title }}</p>
      }
    }
    <p>Pinned: {{ byId().get(pinnedId())?.title ?? 'none' }}</p>

    <!-- Sections -->
    @for (g of byAssignee(); track g.key) {
      <h3>{{ g.key }} · {{ g.items.length }}</h3>
      @for (t of g.items; track t.id) {
        <p>{{ t.title }}</p>
      }
    }

    <!-- Maps and objects -->
    @for (e of priceList(); track e.key) {
      <p>{{ e.key }}: {{ e.value }}</p>
    }
    <p>Apples cost {{ prices().apple }}</p>

    <!-- Paging -->
    @for (t of pageItems(); track t.id) {
      <p>{{ t.title }}</p>
    }
    <button [disabled]="page() === 0" (click)="page.set(page() - 1)">Previous</button>
    Page {{ page() + 1 }} of {{ pageCount() }}
    <button [disabled]="page() + 1 >= pageCount()" (click)="page.set(page() + 1)">Next</button>

    <!-- A response with items and a total -->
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
    <p>{{ serverTotal() }} tasks</p>
    @for (title of titles(); track $index) {
      <p>{{ title }}</p>
    }

    <!-- Keep the last page while the next one loads -->
    @if (!pageTasks.hasValue()) {
      <p>Loading…</p>
    } @else {
      <ul [class.dimmed]="pageTasks.isLoading()">
        @for (t of pageTasks(); track t.id) {
          <li>{{ t.title }}</li>
        }
      </ul>
    }

    <!-- One view model -->
    @let v = view();
    <p>{{ v.count }} tasks, {{ v.counts.open ?? 0 }} open</p>
    @for (t of v.items; track t.id) {
      <p>{{ t.title }}</p>
    }
  `,
})
export class TaskBoard {
  readonly tasks = querySignal<Task>([]);
  readonly search = signal('');
  readonly selected = signal<readonly number[]>([]);
  readonly pinnedId = signal(1);
  readonly statuses: readonly Status[] = ['open', 'review', 'done'];

  // Lists and single values
  readonly visible = this.tasks.where((t) =>
    t.title.toLowerCase().includes(this.search().toLowerCase()),
  );
  readonly visibleCount = this.visible.count();
  readonly next = this.visible.firstOrDefault((t) => t.status === 'open');

  // By key
  readonly counts = this.visible
    .countBy((t) => t.status)
    .toRecord(
      (e) => e.key,
      (e) => e.value,
    );
  readonly byStatus = this.visible.toLookup((t) => t.status);
  readonly byId = this.tasks.toMap((t) => t.id);
  readonly selectedIds = from(this.selected).toSet();

  // Sections
  readonly byAssignee = this.visible.orderBy((t) => t.assignee).groupBy((t) => t.assignee);

  // Maps and objects
  readonly prices = signal({ apple: 3, pear: 12, fig: 7 });
  readonly priceList = from(this.prices).orderBy((e) => e.value);

  // Paging
  readonly pageSize = 10;
  readonly page = signal(0);
  readonly pageItems = this.visible
    .skip(computed(() => this.page() * this.pageSize))
    .take(this.pageSize);
  readonly pageCount = computed(() => Math.max(1, Math.ceil(this.visibleCount() / this.pageSize)));

  // A response with items and a total
  readonly response = httpResource<TaskPage>(() => `/api/tasks?page=${this.page()}`);
  readonly serverOpen = from(this.response, (r) => r.items).where((t) => t.status !== 'done');
  readonly serverOpenCount = this.serverOpen.count();
  readonly serverTotal = computed(() =>
    this.response.hasValue() ? this.response.value().total : 0,
  );
  readonly titles = from(this.response, (r) => r.items).select((t) => t.title);

  // Keep the last page while the next one loads
  readonly pageTasks = from(this.response, (r) => r.items, { keepPrevious: true });

  // In a service
  readonly store = inject(TaskStore);

  // In event handlers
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

  // In computed and linkedSignal
  readonly saving = signal(false);
  readonly selectedCount = this.selectedTasks.count();
  readonly canArchive = computed(() => this.selectedCount() > 0 && !this.saving());

  readonly activeId = linkedSignal<readonly Task[], number | undefined>({
    source: this.visible,
    computation: (list, previous) =>
      list.some((t) => t.id === previous?.value) ? previous?.value : list[0]?.id,
  });

  // With RxJS
  readonly openCount$ = toObservable(this.store.openCount);
  readonly live = toSignal(inject(TaskSocket).tasks$, { initialValue: [] });
  readonly liveOpen = from(this.live).where((t) => t.status !== 'done');

  // In effect
  private readonly title = inject(Title);

  constructor() {
    effect(() => this.title.setTitle(`${this.store.openCount()} open tasks`));
    effect(() => {
      const error = this.store.open.error();
      if (error) console.error('Could not load the tasks', error);
    });
  }

  // One view model
  readonly view = computed(() => ({
    items: this.pageItems(),
    count: this.visibleCount(),
    counts: this.counts(),
  }));
}
