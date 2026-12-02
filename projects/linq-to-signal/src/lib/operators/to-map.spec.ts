import { signal } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { trackRuns } from '../../testing';
import { toMap } from './to-map';

interface User {
  readonly id: number;
  readonly name: string;
}

const ann: User = { id: 1, name: 'Ann' };
const bob: User = { id: 2, name: 'Bob' };

describe('toMap', () => {
  it('builds a map from key to element, in source order', () => {
    const map = toMap<User, number>((u) => u.id)(signal([bob, ann]))();
    expect([...map]).toEqual([
      [2, bob],
      [1, ann],
    ]);
  });

  it('maps to value(item, index) when given a value selector', () => {
    const map = toMap<User, number, string>(
      (u) => u.id,
      (u, i) => `${i}:${u.name}`,
    )(signal([ann, bob]))();
    expect([...map]).toEqual([
      [1, '0:Ann'],
      [2, '1:Bob'],
    ]);
  });

  it('throws on a duplicate key, naming the key', () => {
    const result = toMap<User, number>((u) => u.id)(signal([ann, { id: 1, name: 'Other' }]));
    expect(() => result()).toThrow('toMap: duplicate key 1');
  });

  it('returns an empty map for an empty sequence', () => {
    expect(toMap<User, number>((u) => u.id)(signal<User[]>([]))().size).toBe(0);
  });

  it('works with a NaN key', () => {
    const map = toMap<number, number>((x) => x)(signal([NaN, 1]))();
    expect(map.get(NaN)).toBeNaN();
    expect(map.size).toBe(2);
  });

  it('calls key once per element', () => {
    const key = vi.fn((u: User) => u.id);
    toMap(key)(signal([ann, bob]))();
    expect(key).toHaveBeenCalledTimes(2);
  });

  it('reacts to source changes', () => {
    const src = signal([ann]);
    const byId = toMap<User, number>((u) => u.id)(src);
    expect(byId().get(2)).toBeUndefined();
    src.set([ann, bob]);
    expect(byId().get(2)).toBe(bob);
  });

  it('does not notify downstream when the entries are unchanged', () => {
    const src = signal([ann, bob]);
    const tracked = trackRuns(toMap<User, number>((u) => u.id)(src));
    tracked.read();
    src.set([ann, bob]); // new array, same items
    tracked.read();
    expect(tracked.runs).toBe(1);
  });

  it('notifies downstream when only the order changes', () => {
    const src = signal([ann, bob]);
    const tracked = trackRuns(toMap<User, number>((u) => u.id)(src));
    tracked.read();
    src.set([bob, ann]);
    tracked.read();
    expect(tracked.runs).toBe(2);
  });

  it('works with pipe() and from()', () => {
    const src = signal([ann, bob]);
    expect(
      pipe(
        src,
        toMap((u) => u.id),
      )().get(1),
    ).toBe(ann);
    expect(
      from(src)
        .toMap((u) => u.id)()
        .get(2),
    ).toBe(bob);
    expect(
      from(src)
        .toMap(
          (u) => u.name,
          (u) => u.id,
        )()
        .get('Bob'),
    ).toBe(2);
  });
});
