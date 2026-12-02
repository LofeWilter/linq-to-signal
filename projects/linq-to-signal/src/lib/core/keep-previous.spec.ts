import { computed, signal } from '@angular/core';
import type { ResourceRef } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { from } from './from';
import type { ResourceLike } from './types';

interface Todo {
  readonly id: number;
  readonly done: boolean;
}

/**
 * Like Angular's resource() when its params change: the value drops to the default while the
 * new request loads (status `loading`), and stays while `reload()` runs (status `reloading`).
 */
function fakeResource<T>(defaultValue?: T) {
  const value = signal<T | undefined>(defaultValue);
  const loading = signal(true);
  const failure = signal<Error | undefined>(undefined);
  const res: ResourceLike<T | undefined> = {
    value: computed(() => {
      const e = failure();
      if (e) throw e;
      return value();
    }),
    hasValue: () => !failure() && value() !== undefined,
    isLoading: loading.asReadonly(),
    error: failure.asReadonly(),
  };
  return {
    res,
    resolve: (v: T) => {
      failure.set(undefined);
      loading.set(false);
      value.set(v);
    },
    /** New params: the old value is dropped. */
    load: () => {
      failure.set(undefined);
      value.set(defaultValue);
      loading.set(true);
    },
    /** Same params: the old value stays. */
    reload: () => loading.set(true),
    fail: (e: Error) => {
      loading.set(false);
      failure.set(e);
    },
  };
}

const user1: Todo[] = [
  { id: 1, done: false },
  { id: 2, done: true },
  { id: 3, done: false },
];
const user2: Todo[] = [{ id: 4, done: false }];

describe('from(source, { keepPrevious: true })', () => {
  it('reads as empty on the first load', () => {
    const r = fakeResource<Todo[]>();
    const q = from(r.res, { keepPrevious: true });
    expect(q()).toEqual([]);
    expect(q.isLoading()).toBe(true);
    expect(q.hasValue()).toBe(false);
  });

  it('keeps the last elements while new params load, then shows the new ones', () => {
    const r = fakeResource<Todo[]>();
    const open = from(r.res, { keepPrevious: true }).where((t) => !t.done);
    const count = open.count();
    r.resolve(user1);
    expect(open().map((t) => t.id)).toEqual([1, 3]);

    r.load();
    expect(open().map((t) => t.id)).toEqual([1, 3]);
    expect(count()).toBe(2);
    expect(open.isLoading()).toBe(true);
    expect(open.hasValue()).toBe(true);
    expect(count.hasValue()).toBe(true);

    r.resolve(user2);
    expect(open().map((t) => t.id)).toEqual([4]);
    expect(count()).toBe(1);
    expect(open.isLoading()).toBe(false);
    expect(open.hasValue()).toBe(true);
  });

  it('does not notify downstream while it keeps the same elements', () => {
    const r = fakeResource<Todo[]>();
    const q = from(r.res, { keepPrevious: true });
    r.resolve(user1);
    const first = q();
    r.load();
    expect(q()).toBe(first);
  });

  it('keeps the last elements over a default value', () => {
    const r = fakeResource<Todo[]>([]);
    const q = from(r.res, { keepPrevious: true });
    r.resolve(user1);
    expect(q()).toEqual(user1);
    r.load();
    expect(q()).toEqual(user1);
    expect(q.hasValue()).toBe(true);
  });

  it('keeps the elements through reload()', () => {
    const r = fakeResource<Todo[]>();
    const q = from(r.res, { keepPrevious: true });
    r.resolve(user1);
    r.reload();
    expect(q()).toEqual(user1);
    expect(q.isLoading()).toBe(true);
  });

  it('reads as empty when the request fails, and does not bring the old elements back', () => {
    const r = fakeResource<Todo[]>();
    const q = from(r.res, { keepPrevious: true });
    r.resolve(user1);
    r.load();
    r.fail(new Error('404'));
    expect(q()).toEqual([]);
    expect(q.hasValue()).toBe(false);
    expect(q.error()?.message).toBe('404');

    r.load();
    expect(q()).toEqual([]);
    expect(q.hasValue()).toBe(false);
    expect(q.isLoading()).toBe(true);
  });

  it('works with pick', () => {
    const r = fakeResource<{ items: Todo[]; total: number }>();
    const q = from(r.res, (p) => p.items, { keepPrevious: true });
    r.resolve({ items: user1, total: 3 });
    expect(q()).toEqual(user1);
    r.load();
    expect(q()).toEqual(user1);
    r.resolve({ items: user2, total: 1 });
    expect(q()).toEqual(user2);
  });

  it('works on another query over a resource', () => {
    const r = fakeResource<Todo[]>();
    const open = from(
      from(r.res).where((t) => !t.done),
      { keepPrevious: true },
    );
    r.resolve(user1);
    expect(open()).toHaveLength(2);
    r.load();
    expect(open().map((t) => t.id)).toEqual([1, 3]);
    expect(open.hasValue()).toBe(true);
  });

  it('works on Map sources', () => {
    const r = fakeResource<Map<string, number>>();
    const q = from(r.res, { keepPrevious: true }).select((e) => e.key);
    r.resolve(new Map([['a', 1]]));
    expect(q()).toEqual(['a']);
    r.load();
    expect(q()).toEqual(['a']);
  });

  it('keeps what it last returned: a value never read is not kept', () => {
    const r = fakeResource<Todo[]>();
    const q = from(r.res, { keepPrevious: true });
    r.resolve(user1);
    r.load();
    expect(q()).toEqual([]);
  });

  it('changes nothing without a loading state', () => {
    const s = signal<Todo[]>(user1);
    const q = from(s, { keepPrevious: true });
    s.set(user2);
    expect(q()).toEqual(user2);
    expect(q.hasValue()).toBe(true);
    expect(from(user1, { keepPrevious: true })()).toEqual(user1);
  });

  it('without the option, the list empties while new params load', () => {
    const r = fakeResource<Todo[]>();
    const q = from(r.res);
    r.resolve(user1);
    r.load();
    expect(q()).toEqual([]);
    expect(q.hasValue()).toBe(false);
  });

  it("types with Angular's ResourceRef", () => {
    // Compile-time check (never called).
    const types = (
      r: ResourceRef<{ items: Todo[] } | undefined>,
      m: ResourceRef<Map<string, Todo>>,
    ) => {
      const a: Todo[] = [...from(r, (p) => p.items, { keepPrevious: true })()];
      const b: readonly string[] = from(m, { keepPrevious: true }).select((e) => e.key)();
      return [a, b];
    };
    expect(types).toBeTypeOf('function');
  });
});
