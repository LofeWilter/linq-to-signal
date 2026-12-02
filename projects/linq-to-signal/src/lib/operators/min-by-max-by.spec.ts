import { signal } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { maxBy, minBy } from './min-by-max-by';

interface User {
  readonly name: string;
  readonly age?: number | null;
}

const ann: User = { name: 'Ann', age: 30 };
const bob: User = { name: 'Bob', age: 20 };
const cid: User = { name: 'Cid', age: 40 };

describe('minBy / maxBy', () => {
  it('returns the element with the smallest / largest key', () => {
    const src = signal([ann, bob, cid]);
    expect(minBy<User, number | null | undefined>((u) => u.age)(src)()).toBe(bob);
    expect(maxBy<User, number | null | undefined>((u) => u.age)(src)()).toBe(cid);
  });

  it('is undefined for an empty sequence', () => {
    const src = signal<readonly User[]>([]);
    expect(minBy<User, unknown>((u) => u.age)(src)()).toBeUndefined();
    expect(maxBy<User, unknown>((u) => u.age)(src)()).toBeUndefined();
  });

  it('picks the first element on ties', () => {
    const a = { id: 'a', v: 1 };
    const b = { id: 'b', v: 1 };
    const src = signal([a, b]);
    expect(minBy<typeof a, number>((x) => x.v)(src)()).toBe(a);
    expect(maxBy<typeof a, number>((x) => x.v)(src)()).toBe(a);
  });

  it('skips null and undefined keys', () => {
    const noAge: User = { name: 'X' };
    const nullAge: User = { name: 'Y', age: null };
    const src = signal([noAge, ann, nullAge, bob]);
    expect(minBy<User, unknown>((u) => u.age)(src)()).toBe(bob);
    expect(maxBy<User, unknown>((u) => u.age)(src)()).toBe(ann);
  });

  it('is undefined when every key is missing', () => {
    const src = signal<readonly User[]>([{ name: 'X' }, { name: 'Y', age: null }]);
    expect(minBy<User, unknown>((u) => u.age)(src)()).toBeUndefined();
    expect(maxBy<User, unknown>((u) => u.age)(src)()).toBeUndefined();
  });

  it('uses a custom comparer', () => {
    const src = signal(['banana', 'Apple', 'cherry']);
    const ci = (a: string, b: string) => a.localeCompare(b, 'en', { sensitivity: 'base' });
    expect(minBy<string, string>((s) => s, ci)(src)()).toBe('Apple');
    expect(maxBy<string, string>((s) => s, ci)(src)()).toBe('cherry');
    // the default compare is culture-aware, not by code unit
    expect(maxBy<string, string>((s) => s)(signal(['b', 'C']))()).toBe('C');
  });

  it('treats NaN keys as the smallest, like .NET', () => {
    expect(minBy<number, number>((x) => x)(signal([1, NaN, 0]))()).toBeNaN();
    expect(maxBy<number, number>((x) => x)(signal([NaN, 5, NaN]))()).toBe(5);
  });

  it('compares Dates with the default comparer', () => {
    const old = { at: new Date(2020, 0, 1) };
    const recent = { at: new Date(2024, 0, 1) };
    expect(maxBy<typeof old, Date>((p) => p.at)(signal([old, recent]))()).toBe(recent);
  });

  it('calls key exactly once per element', () => {
    const key = vi.fn((u: User) => u.age);
    minBy(key)(signal([ann, bob, cid]))();
    expect(key).toHaveBeenCalledTimes(3);
  });

  it('handles very large arrays', () => {
    const big = Array.from({ length: 500_000 }, (_, i) => ({ v: i }));
    const src = signal(big);
    expect(minBy<{ v: number }, number>((x) => x.v)(src)()).toBe(big[0]);
    expect(maxBy<{ v: number }, number>((x) => x.v)(src)()).toBe(big[499_999]);
  });

  it('reacts to source changes', () => {
    const src = signal([ann, bob]);
    const youngest = minBy<User, unknown>((u) => u.age)(src);
    expect(youngest()).toBe(bob);
    src.set([ann, cid]);
    expect(youngest()).toBe(ann);
  });

  it('works with pipe() and from()', () => {
    const src = signal([ann, bob, cid]);
    expect(
      pipe(
        src,
        minBy((u) => u.age),
      )(),
    ).toBe(bob);
    expect(from(src).minBy((u) => u.age)()).toBe(bob);
    expect(from(src).maxBy((u) => u.age)()).toBe(cid);
  });
});
