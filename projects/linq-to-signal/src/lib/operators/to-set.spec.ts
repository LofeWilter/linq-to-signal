import { signal } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { trackRuns } from '../../testing';
import { toSet } from './to-set';

interface User {
  readonly id: number;
  readonly name: string;
}

const ann: User = { id: 1, name: 'Ann' };
const bob: User = { id: 2, name: 'Bob' };

describe('toSet', () => {
  it('builds a set of the elements', () => {
    expect([...toSet<string>()(signal(['a', 'b']))()]).toEqual(['a', 'b']);
  });

  it('builds a set of keys when given a key', () => {
    const ids = toSet<User, number>((u) => u.id)(signal([ann, bob]))();
    expect(ids.has(1)).toBe(true);
    expect(ids.has(3)).toBe(false);
  });

  it('collapses duplicates and stores NaN once', () => {
    expect([...toSet<number>()(signal([1, 1, NaN, NaN, 0, -0]))()]).toEqual([1, NaN, 0]);
    expect(toSet<User, number>((u) => u.id)(signal([ann, { id: 1, name: 'x' }]))().size).toBe(1);
  });

  it('returns an empty set for an empty sequence', () => {
    expect(toSet<number>()(signal<number[]>([]))().size).toBe(0);
  });

  it('calls key once per element', () => {
    const key = vi.fn((u: User) => u.id);
    toSet(key)(signal([ann, bob]))();
    expect(key).toHaveBeenCalledTimes(2);
    expect(key).toHaveBeenCalledWith(ann);
  });

  it('reacts to source changes', () => {
    const src = signal([ann]);
    const ids = toSet<User, number>((u) => u.id)(src);
    expect(ids().has(2)).toBe(false);
    src.set([ann, bob]);
    expect(ids().has(2)).toBe(true);
  });

  it('does not notify downstream when the members are unchanged, in any order', () => {
    const src = signal([ann, bob]);
    const tracked = trackRuns(toSet<User, number>((u) => u.id)(src));
    tracked.read();
    src.set([{ id: 1, name: 'Ann 2' }, bob]); // new element, same key
    tracked.read();
    src.set([bob, ann]); // only the order changed
    tracked.read();
    expect(tracked.runs).toBe(1);
  });

  it('notifies downstream when a member changes', () => {
    const src = signal([1, 2]);
    const tracked = trackRuns(toSet<number>()(src));
    tracked.read();
    src.set([1, 3]);
    tracked.read();
    expect(tracked.runs).toBe(2);
  });

  it('works with pipe() and from()', () => {
    const src = signal([ann, bob]);
    expect(pipe(signal([1, 2]), toSet())().has(2)).toBe(true);
    expect(
      pipe(
        src,
        toSet((u) => u.name),
      )().has('Ann'),
    ).toBe(true);
    expect(
      from(src)
        .toSet((u) => u.id)()
        .has(1),
    ).toBe(true);
    expect(
      from(src)
        .select((u) => u.name)
        .toSet()()
        .has('Bob'),
    ).toBe(true);
  });
});
