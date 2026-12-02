import { computed, isSignal } from '@angular/core';
import type { Signal, WritableSignal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { trackRuns } from '../../testing';
import { pipe } from './pipe';
import { querySignal } from './query-signal';
import { where } from '../operators';
import type { Query } from './from';

interface Todo {
  readonly id: number;
  readonly done: boolean;
}

const a: Todo = { id: 1, done: true };
const b: Todo = { id: 2, done: false };
const c: Todo = { id: 3, done: false };

/** Writable like a `WritableSignal` (`isWritableSignal` needs Angular 21, the library supports 20). */
const isWritable = (value: unknown) =>
  isSignal(value) &&
  typeof (value as { set?: unknown }).set === 'function' &&
  typeof (value as { update?: unknown }).update === 'function';

describe('querySignal()', () => {
  it('is an Angular WritableSignal with the initial array', () => {
    const todos = querySignal([a, b]);
    expect(isSignal(todos)).toBe(true);
    expect(isWritable(todos)).toBe(true);
    expect(todos()).toEqual([a, b]);
    const asWritable: WritableSignal<readonly Todo[]> = todos;
    expect(asWritable).toBe(todos);
  });

  it('starts empty without an initial array', () => {
    const todos = querySignal<Todo>();
    expect(todos()).toEqual([]);
    expect(todos.count()()).toBe(0);
  });

  it('has every query method, and derived queries follow set and update', () => {
    const todos = querySignal<Todo>([a, b]);
    const open = todos.where((t) => !t.done).select((t) => t.id);
    const count = todos.count();
    expect(open()).toEqual([2]);
    todos.set([a, b, c]);
    expect(open()).toEqual([2, 3]);
    todos.update((xs) => xs.filter((t) => t.id !== 2));
    expect(open()).toEqual([3]);
    expect(count()).toBe(2);
  });

  it('push appends without mutating the previous array', () => {
    const todos = querySignal<Todo>([a]);
    const before = todos();
    todos.push(b, c);
    expect(todos()).toEqual([a, b, c]);
    expect(before).toEqual([a]);
    expect(todos()).not.toBe(before);
  });

  it('push with no items does not notify', () => {
    const todos = querySignal<Todo>([a]);
    const tracked = trackRuns(todos);
    tracked.read();
    todos.push();
    tracked.read();
    expect(tracked.runs).toBe(1);
  });

  it('uses shallow equality: setting the same elements does not notify', () => {
    const todos = querySignal<Todo>([a, b]);
    const tracked = trackRuns(todos.where((t) => t.done));
    tracked.read();
    todos.set([a, b]);
    tracked.read();
    expect(tracked.runs).toBe(1);
  });

  it('asReadonly returns a read-only Query that follows writes', () => {
    const todos = querySignal<Todo>([a]);
    const view = todos.asReadonly();
    expect(isWritable(view)).toBe(false);
    expect(view.select((t) => t.id)()).toEqual([1]);
    todos.push(b);
    expect(view()).toEqual([a, b]);
    expect(todos.asReadonly()).toBe(view);
  });

  it('derived queries are read-only', () => {
    const todos = querySignal<Todo>([a]);
    const open: Query<Todo> = todos.where((t) => !t.done);
    expect(isWritable(open)).toBe(false);
    expect('push' in open).toBe(false);
    // Compile-time check: only the root querySignal is writable (never called).
    // @ts-expect-error: no set on a derived query
    const write = () => open.set([]);
    expect(write).toBeTypeOf('function');
  });

  it('works as a pipe() source and inside computed', () => {
    const todos = querySignal<Todo>([a, b]);
    const done: Signal<readonly Todo[]> = pipe(
      todos,
      where((t) => t.done),
    );
    const ids = computed(() => todos().map((t) => t.id));
    todos.push(c);
    expect(done()).toEqual([a]);
    expect(ids()).toEqual([1, 2, 3]);
  });
});
