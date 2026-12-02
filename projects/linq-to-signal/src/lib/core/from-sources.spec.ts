import { computed, signal } from '@angular/core';
import type { ResourceRef, Signal } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { trackRuns } from '../../testing';
import { from } from './from';
import type { KeyValue, ResourceLike } from './types';

interface Todo {
  readonly id: number;
  readonly done: boolean;
}

/**
 * Behaves like Angular's `resource()` for what `from()` relies on: `value()` throws in the
 * error state, and `hasValue()` is false then and while there is no value.
 */
function fakeResource<T>(initial?: T) {
  const value = signal<T | undefined>(initial);
  const error = signal<Error | undefined>(undefined);
  const res: ResourceLike<T | undefined> = {
    value: computed(() => {
      const e = error();
      if (e) throw e;
      return value();
    }),
    hasValue: () => !error() && value() !== undefined,
  };
  return {
    res,
    resolve: (v: T) => {
      error.set(undefined);
      value.set(v);
    },
    fail: (e: Error) => error.set(e),
  };
}

const todos: Todo[] = [
  { id: 1, done: true },
  { id: 2, done: false },
];

describe('from() with a resource', () => {
  it('reads [] while the resource has no value yet', () => {
    const { res } = fakeResource<Todo[]>();
    const q = from(res);
    expect(q()).toEqual([]);
    expect(q.count()()).toBe(0);
  });

  it('reads the value once it has loaded', () => {
    const { res, resolve } = fakeResource<Todo[]>();
    const open = from(res).where((t) => !t.done);
    resolve(todos);
    expect(open()).toEqual([{ id: 2, done: false }]);
  });

  it('reads [] in the error state instead of throwing', () => {
    const { res, resolve, fail } = fakeResource<Todo[]>(todos);
    const count = from(res).count();
    expect(count()).toBe(2);
    fail(new Error('server error'));
    expect(() => res.value()).toThrow('server error');
    expect(count()).toBe(0);
    resolve(todos);
    expect(count()).toBe(2);
  });

  it('does not notify downstream while it stays empty (loading, error, loading)', () => {
    const { res, fail, resolve } = fakeResource<Todo[]>();
    const tracked = trackRuns(from(res));
    tracked.read();
    fail(new Error('x'));
    tracked.read();
    resolve([]);
    tracked.read();
    expect(tracked.runs).toBe(1);
  });

  it('works as the second source of a join', () => {
    const users = fakeResource([{ id: 1, name: 'Ann' }]);
    const userTodos = fakeResource([{ id: 10, userId: 1 }]);
    const rows = from(users.res).groupJoin(
      from(userTodos.res),
      (u) => u.id,
      (t) => t.userId,
      (u, ts) => `${u.name}:${ts.length}`,
    );
    expect(rows()).toEqual(['Ann:1']);
    userTodos.fail(new Error('x'));
    expect(rows()).toEqual(['Ann:0']);
  });

  it("accepts Angular's ResourceRef types", () => {
    // Compile-time checks: these lines must type-check (the resources are never read).
    const typed = (r: ResourceRef<Todo[]>) => from(r).where((t) => t.done);
    const maybe = (r: ResourceRef<Todo[] | undefined>) => from(r).select((t) => t.id);
    expect(typed).toBeTypeOf('function');
    expect(maybe).toBeTypeOf('function');
  });
});

describe('from() with a nullable signal', () => {
  it('reads undefined and null as []', () => {
    const src = signal<Todo[] | undefined | null>(undefined);
    const ids = from(src).select((t) => t.id);
    expect(ids()).toEqual([]);
    src.set(null);
    expect(ids()).toEqual([]);
    src.set(todos);
    expect(ids()).toEqual([1, 2]);
  });

  it('infers the element type from a plain array signal as before', () => {
    const src: Signal<readonly Todo[]> = signal(todos);
    const done: Signal<readonly Todo[]> = from(src).where((t) => t.done);
    expect(done()).toEqual([{ id: 1, done: true }]);
  });
});

describe('from() with a plain array', () => {
  it('queries the array as a constant', () => {
    const q = from(todos).where((t) => !t.done);
    expect(q()).toEqual([{ id: 2, done: false }]);
    expect(from(todos).count()()).toBe(2);
    expect(from<number>([]).sum()()).toBe(0);
  });

  it('infers the element type', () => {
    const ids: Signal<readonly number[]> = from([3, 1, 2]).orderBy((x) => x);
    expect(ids()).toEqual([1, 2, 3]);
  });
});

describe('from() with a Map', () => {
  it('queries the entries as { key, value } in insertion order', () => {
    const stock = signal(
      new Map([
        ['b', 0],
        ['a', 5],
      ]),
    );
    const entries: Signal<readonly KeyValue<string, number>[]> = from(stock);
    expect(entries()).toEqual([
      { key: 'b', value: 0 },
      { key: 'a', value: 5 },
    ]);
    expect(
      from(stock)
        .where((e) => e.value === 0)
        .select((e) => e.key)(),
    ).toEqual(['b']);
  });

  it('keeps key types', () => {
    const byId = new Map([[1, 'Ann']]);
    const keys: Signal<readonly number[]> = from(byId).select((e) => e.key);
    expect(keys()).toEqual([1]);
  });

  it('follows a replaced map', () => {
    const stock = signal(new Map([['a', 1]]));
    const total = from(stock).sum((e) => e.value);
    stock.set(new Map([...stock(), ['b', 2]]));
    expect(total()).toBe(3);
  });
});

describe('from() with a plain object', () => {
  type Prices = Record<string, number>;

  it('queries own enumerable keys as { key, value }', () => {
    const prices = signal<Prices>({ apple: 3, pear: 12 });
    const expensive = from(prices)
      .where((e) => e.value > 10)
      .select((e) => e.key);
    expect(expensive()).toEqual(['pear']);
    prices.set({ ...prices(), plum: 20 });
    expect(expensive()).toEqual(['pear', 'plum']);
  });

  it('accepts a constant object and a resource of an object', () => {
    expect(from({ a: 1, b: 2 }).count()()).toBe(2);
    const { res, resolve } = fakeResource<Prices>();
    const keys = from(res).select((e) => e.key);
    expect(keys()).toEqual([]);
    resolve({ x: 1 });
    expect(keys()).toEqual(['x']);
  });

  it('types keys from the object type, with number keys as strings', () => {
    const fixed = from({ apple: 3, pear: 'ripe' }).select((e) =>
      e.key === 'apple' ? e.value.toFixed(1) : e.value.toUpperCase(),
    );
    expect(fixed()).toEqual(['3.0', 'RIPE']);
    const numbered: Signal<readonly KeyValue<`${number}`, string>[]> = from(
      signal<Record<number, string>>({ 2: 'b', 1: 'a' }),
    );
    expect(numbered()).toEqual([
      { key: '1', value: 'a' },
      { key: '2', value: 'b' },
    ]);
  });

  it('rejects a value typed with an interface', () => {
    const user: Todo = { id: 1, done: true };
    // Compile-time check: an interface is a single object, not a dictionary (never called).
    // @ts-expect-error: Todo is an interface
    const wrong = () => from(signal(user));
    expect(wrong).toBeTypeOf('function');
  });

  it('reuses entries whose value did not change', () => {
    const prices = signal<Prices>({ apple: 3, pear: 12 });
    const entries = from(prices);
    const [apple, pear] = entries();
    prices.set({ apple: 3, pear: 15 });
    const [apple2, pear2] = entries();
    expect(apple2).toBe(apple);
    expect(pear2).not.toBe(pear);
    expect(pear2).toEqual({ key: 'pear', value: 15 });
  });

  it('does not notify downstream for an equal object', () => {
    const prices = signal<Prices>({ apple: 3 });
    const tracked = trackRuns(from(prices).where((e) => e.value > 1));
    tracked.read();
    prices.set({ apple: 3 });
    tracked.read();
    expect(tracked.runs).toBe(1);
  });

  it('skips steps that only see unchanged entries', () => {
    const prices = signal<Prices>({ apple: 3, pear: 12 });
    const cheap = from(prices).where((e) => e.value < 10);
    const tracked = trackRuns(cheap);
    tracked.read();
    prices.set({ apple: 3, pear: 15 }); // only an expensive entry changed
    tracked.read();
    expect(tracked.runs).toBe(1);
  });

  it('treats an object as a resource only when value is a signal and hasValue a method', () => {
    const looksLike = { value: 1, hasValue: 2 };
    expect(from(looksLike)()).toEqual([
      { key: 'value', value: 1 },
      { key: 'hasValue', value: 2 },
    ]);
  });
});

describe('from() with a Set', () => {
  it('queries the members in insertion order', () => {
    const tags = signal(new Set(['b', 'a']));
    const sorted: Signal<readonly string[]> = from(tags).orderBy((t) => t);
    expect(sorted()).toEqual(['a', 'b']);
    tags.set(new Set([...tags(), 'c']));
    expect(from(tags).count()()).toBe(3);
    expect(sorted()).toEqual(['a', 'b', 'c']);
  });
});

describe('from() with other values', () => {
  it('throws a TypeError when read with a string or number', () => {
    const text = signal<unknown>('abc');
    const q = from(text as Signal<readonly unknown[]>);
    expect(() => q()).toThrow('from: expected an array, Map, Set or object, got a string');
  });
});

describe('from() with pick', () => {
  interface Page {
    readonly items: readonly Todo[];
    readonly total: number;
  }

  it('queries the picked array of a resource, empty while loading and on error', () => {
    const { res, resolve, fail } = fakeResource<Page>();
    const pick = vi.fn((p: Page) => p.items);
    const open = from(res, pick).where((t) => !t.done);
    expect(open()).toEqual([]);
    expect(pick).not.toHaveBeenCalled();
    resolve({ items: todos, total: 40 });
    expect(open()).toEqual([{ id: 2, done: false }]);
    fail(new Error('server error'));
    expect(open()).toEqual([]);
  });

  it('works with a signal, a plain value and a pick that returns undefined', () => {
    const page = signal<Page | undefined>({ items: todos, total: 2 });
    const ids = from(page, (p) => p.items).select((t) => t.id);
    expect(ids()).toEqual([1, 2]);
    page.set(undefined);
    expect(ids()).toEqual([]);
    expect(from({ items: todos, total: 2 }, (p) => p.items).count()()).toBe(2);
    const maybe = signal<{ items?: Todo[] }>({});
    expect(from(maybe, (p) => p.items)()).toEqual([]);
  });

  it('does not notify downstream when only another field changes', () => {
    const page = signal<Page>({ items: todos, total: 2 });
    const tracked = trackRuns(from(page, (p) => p.items).where((t) => t.done));
    tracked.read();
    page.set({ items: todos, total: 99 });
    tracked.read();
    expect(tracked.runs).toBe(1);
  });

  it("infers the element type from Angular's ResourceRef", () => {
    // Compile-time check (never called).
    const titles = (r: ResourceRef<Page | undefined>): Signal<readonly number[]> =>
      from(r, (p) => p.items).select((t) => t.id);
    expect(titles).toBeTypeOf('function');
  });
});
