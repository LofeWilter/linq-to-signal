import { signal } from '@angular/core';
import type { Signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { trackRuns } from '../../testing';
import { where } from './where';

interface User {
  readonly name: string;
  readonly role: 'admin' | 'user';
}
interface Admin extends User {
  readonly role: 'admin';
  readonly permissions: readonly string[];
}

const isAdmin = (u: User): u is Admin => u.role === 'admin';

const ann: Admin = { name: 'Ann', role: 'admin', permissions: ['all'] };
const bob: User = { name: 'Bob', role: 'user' };

describe('where', () => {
  it('keeps matching elements', () => {
    const src = signal([1, 2, 3, 4]);
    expect(where<number>((x) => x % 2 === 0)(src)()).toEqual([2, 4]);
  });

  it('passes the index to the predicate', () => {
    const src = signal(['a', 'b', 'c', 'd']);
    expect(where<string>((_, i) => i >= 2)(src)()).toEqual(['c', 'd']);
  });

  it('reacts to source changes', () => {
    const src = signal([1, 2]);
    const evens = where<number>((x) => x % 2 === 0)(src);
    expect(evens()).toEqual([2]);
    src.set([2, 4, 6]);
    expect(evens()).toEqual([2, 4, 6]);
  });

  it('tracks signals read inside the predicate', () => {
    const min = signal(2);
    const src = signal([1, 2, 3]);
    const result = where<number>((x) => x >= min())(src);
    expect(result()).toEqual([2, 3]);
    min.set(3);
    expect(result()).toEqual([3]);
  });

  it('does not notify downstream when the filtered result is unchanged', () => {
    const src = signal([1, 2, 3]);
    const tracked = trackRuns(where<number>((x) => x % 2 === 0)(src));
    tracked.read();
    src.set([1, 2, 3, 5]); // new array, same evens
    tracked.read();
    expect(tracked.runs).toBe(1);
  });

  it('does not mutate the source array', () => {
    const items = Object.freeze([3, 1, 2]);
    expect(() => where<number>((x) => x > 1)(signal(items))()).not.toThrow();
  });

  it('works with pipe() and from()', () => {
    const src = signal([1, 2, 3]);
    expect(
      pipe(
        src,
        where((x) => x > 1),
      )(),
    ).toEqual([2, 3]);
    expect(from(src).where((x) => x > 1)()).toEqual([2, 3]);
  });

  describe('type guard', () => {
    it('narrows the element type', () => {
      const users = signal<readonly User[]>([ann, bob]);
      const admins: Signal<readonly Admin[]> = where(isAdmin)(users);
      expect(admins()).toEqual([ann]);
      // @ts-expect-error a boolean predicate does not narrow
      const notNarrowed: Signal<readonly Admin[]> = where<User>((u) => u.role === 'admin')(users);
      expect(notNarrowed()).toEqual([ann]);
    });

    it('narrows away null and undefined', () => {
      const src = signal<readonly (number | null | undefined)[]>([1, null, 2, undefined]);
      const present: Signal<readonly number[]> = where(
        (x: number | null | undefined): x is number => x != null,
      )(src);
      expect(present()).toEqual([1, 2]);
    });

    it('gives the same runtime result as a boolean predicate', () => {
      const users = signal<readonly User[]>([bob, ann, bob]);
      expect(where(isAdmin)(users)()).toEqual(where<User>((u) => u.role === 'admin')(users)());
    });

    it('works with pipe() and from()', () => {
      const users = signal<readonly User[]>([ann, bob]);
      expect(pipe(users, where(isAdmin))()).toEqual([ann]);
      expect(
        from(users)
          .where(isAdmin)
          .select((a) => a.permissions.length)(),
      ).toEqual([1]);
    });
  });
});
