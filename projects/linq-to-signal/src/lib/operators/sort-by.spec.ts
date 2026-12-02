import { signal } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { asc, desc } from '../core/comparer';
import { sortBy } from './sort-by';

interface P {
  last: string;
  first: string;
  age: number;
}

const people = signal<P[]>([
  { last: 'Smith', first: 'Bob', age: 40 },
  { last: 'Doe', first: 'Ann', age: 30 },
  { last: 'Smith', first: 'Amy', age: 25 },
  { last: 'Doe', first: 'Zed', age: 30 },
]);
const names = (ps: readonly P[]) => ps.map((p) => `${p.first} ${p.last}`);

describe('sortBy', () => {
  it('sorts by several keys', () => {
    const sorted = sortBy<P>(
      asc((p) => p.last),
      asc((p) => p.first),
    )(people);
    expect(names(sorted())).toEqual(['Ann Doe', 'Zed Doe', 'Amy Smith', 'Bob Smith']);
  });

  it('supports mixed directions', () => {
    const sorted = sortBy<P>(
      desc((p) => p.age),
      asc((p) => p.first),
    )(people);
    expect(names(sorted())).toEqual(['Bob Smith', 'Ann Doe', 'Zed Doe', 'Amy Smith']);
  });

  it('sorts by three or more keys, with mixed directions', () => {
    interface R {
      a: number;
      b: number;
      c: number;
      id: string;
    }
    const rows = signal<R[]>([
      { a: 1, b: 2, c: 1, id: 'w' },
      { a: 1, b: 2, c: 2, id: 'x' },
      { a: 1, b: 1, c: 9, id: 'y' },
      { a: 0, b: 9, c: 9, id: 'z' },
      { a: 1, b: 2, c: 2, id: 'x2' },
    ]);
    const sorted = sortBy<R>(
      asc((r) => r.a),
      desc((r) => r.b),
      desc((r) => r.c),
    )(rows);
    expect(sorted().map((r) => r.id)).toEqual(['z', 'x', 'x2', 'w', 'y']);
  });

  it('is stable when all keys are equal', () => {
    const sorted = sortBy<P>(asc((p) => p.age))(people);
    expect(names(sorted())).toEqual(['Amy Smith', 'Ann Doe', 'Zed Doe', 'Bob Smith']);
  });

  it('with no keys returns the source order', () => {
    expect(names(sortBy<P>()(people)())).toEqual(names(people()));
  });

  it('calls every key selector once per element (not once per comparison)', () => {
    const key = vi.fn((p: P) => p.age);
    sortBy<P>(asc(key))(people)();
    expect(key).toHaveBeenCalledTimes(people().length);
  });

  it('never mutates the source array', () => {
    const items = Object.freeze([3, 1, 2]);
    expect(sortBy<number>(asc((x) => x))(signal(items))()).toEqual([1, 2, 3]);
  });

  it('powers from().orderBy().thenBy()', () => {
    const q = from(people)
      .orderBy((p) => p.last)
      .thenByDescending((p) => p.first);
    expect(names(q())).toEqual(['Zed Doe', 'Ann Doe', 'Bob Smith', 'Amy Smith']);
    expect(
      names(
        pipe(
          people,
          sortBy(
            asc((p) => p.last),
            desc((p) => p.first),
          ),
        )(),
      ),
    ).toEqual(names(q()));
  });
});
