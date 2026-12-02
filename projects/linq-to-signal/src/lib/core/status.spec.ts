import { computed, signal } from '@angular/core';
import type { ResourceRef } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { where } from '../operators';
import { from } from './from';
import { pipe } from './pipe';
import { querySignal } from './query-signal';
import type { QueryStatus, ResourceLike } from './types';

interface Todo {
  readonly id: number;
  readonly userId: number;
  readonly done: boolean;
}
interface User {
  readonly id: number;
  readonly name: string;
}

/** Like Angular's resource() for what the status reads: loading, error and value. */
function fakeResource<T>() {
  const value = signal<T | undefined>(undefined);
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
    reload: () => loading.set(true),
    fail: (e: Error) => {
      loading.set(false);
      failure.set(e);
    },
  };
}

const read = (s: QueryStatus) => ({
  isLoading: s.isLoading(),
  error: s.error()?.message,
  hasValue: s.hasValue(),
});
const LOADING = { isLoading: true, error: undefined, hasValue: false };
const LOADED = { isLoading: false, error: undefined, hasValue: true };

const todos: Todo[] = [
  { id: 1, userId: 1, done: false },
  { id: 2, userId: 1, done: true },
];

describe('query status', () => {
  it('follows a resource: loading, loaded, reloading, failed', () => {
    const { res, resolve, reload, fail } = fakeResource<Todo[]>();
    const open = from(res).where((t) => !t.done);
    expect(read(open)).toEqual(LOADING);
    resolve(todos);
    expect(read(open)).toEqual(LOADED);
    reload();
    expect(read(open)).toEqual({ ...LOADED, isLoading: true });
    fail(new Error('offline'));
    expect(read(open)).toEqual({ isLoading: false, error: 'offline', hasValue: false });
    expect(open()).toEqual([]);
  });

  it('travels down the whole chain, ordered queries and single values included', () => {
    const { res, resolve } = fakeResource<Todo[]>();
    const base = from(res);
    const chain = [
      base.where((t) => !t.done).select((t) => t.id),
      base.orderBy((t) => t.id).thenByDescending((t) => t.userId),
      base.groupBy((t) => t.userId),
      base.count(),
      base.firstOrDefault(),
      base.toMap((t) => t.id),
      base.toRecord((t) => t.id),
    ];
    for (const step of chain) expect(read(step)).toEqual(LOADING);
    resolve(todos);
    for (const step of chain) expect(read(step)).toEqual(LOADED);
  });

  it('is ready for signals, plain values and querySignal', () => {
    expect(read(from(signal(todos)).where((t) => t.done))).toEqual(LOADED);
    expect(read(from(todos).count())).toEqual(LOADED);
    expect(read(querySignal(todos).select((t) => t.id))).toEqual(LOADED);
    expect(read(from({ a: 1 }))).toEqual(LOADED);
  });

  it('follows the resource when a pick is used', () => {
    const { res, resolve } = fakeResource<{ items: Todo[] }>();
    const items = from(res, (r) => r.items);
    expect(read(items)).toEqual(LOADING);
    resolve({ items: todos });
    expect(read(items.count())).toEqual(LOADED);
  });

  it('carries over when a query is passed to from() again', () => {
    const { res, fail } = fakeResource<Todo[]>();
    const open = from(res).where((t) => !t.done); // e.g. exposed by a service
    const mine = from(open).select((t) => t.id);
    fail(new Error('offline'));
    expect(read(mine).error).toBe('offline');
  });

  it('combines both sources of a join', () => {
    const users = fakeResource<User[]>();
    const all = fakeResource<Todo[]>();
    const board = from(users.res).groupJoin(
      from(all.res),
      (u) => u.id,
      (t) => t.userId,
      (u, ts) => `${u.name}:${ts.length}`,
    );
    users.resolve([{ id: 1, name: 'Ann' }]);
    expect(read(board)).toEqual(LOADING); // todos still loading
    all.fail(new Error('todos failed'));
    expect(read(board)).toEqual({ isLoading: false, error: 'todos failed', hasValue: false });
    expect(board()).toEqual(['Ann:0']);
    all.resolve(todos);
    expect(read(board)).toEqual(LOADED);
    expect(read(board.count())).toEqual(LOADED);
  });

  it('combines the other source of concat, union, zip and sequenceEqual', () => {
    const other = fakeResource<Todo[]>();
    const local = from(signal(todos));
    const steps = [
      local.concat(from(other.res)),
      local.union(from(other.res)),
      local.zip(from(other.res)),
      local.sequenceEqual(from(other.res)),
    ];
    for (const s of steps) expect(read(s).isLoading).toBe(true);
    other.resolve(todos);
    for (const s of steps) expect(read(s)).toEqual(LOADED);
  });

  it('reports the first error when both sources fail', () => {
    const a = fakeResource<number[]>();
    const b = fakeResource<number[]>();
    const both = from(a.res).concat(from(b.res));
    b.fail(new Error('b'));
    expect(read(both).error).toBe('b');
    a.fail(new Error('a'));
    expect(read(both).error).toBe('a');
  });

  it('is not on pipe() results', () => {
    const result = pipe(
      signal(todos),
      where((t) => t.done),
    );
    expect('isLoading' in result).toBe(false);
  });

  it("reads Angular's ResourceRef types", () => {
    // Compile-time check (never called).
    const status = (r: ResourceRef<Todo[] | undefined>) => {
      const q = from(r).count();
      const e: Error | undefined = q.error();
      return [q.isLoading(), q.hasValue(), e];
    };
    expect(status).toBeTypeOf('function');
  });
});
