import { signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { trackRuns } from '../../testing';
import { orderBy, orderByDescending } from './order-by';

interface P {
  name: string;
  age: number;
}

const people = (): P[] => [
  { name: 'C', age: 30 },
  { name: 'A', age: 20 },
  { name: 'B', age: 30 },
  { name: 'D', age: 20 },
];

describe('orderBy', () => {
  it('sorts ascending by key', () => {
    expect(orderBy<P, string>((p) => p.name)(signal(people()))().map((p) => p.name)).toEqual([
      'A',
      'B',
      'C',
      'D',
    ]);
  });

  it('is stable (equal keys keep source order)', () => {
    expect(orderBy<P, number>((p) => p.age)(signal(people()))().map((p) => p.name)).toEqual([
      'A',
      'D',
      'C',
      'B',
    ]);
  });

  it('sorts numbers numerically, not as strings', () => {
    expect(orderBy<number, number>((x) => x)(signal([10, 9, 100]))()).toEqual([9, 10, 100]);
  });

  it('puts null/undefined keys first, like .NET', () => {
    const src = signal([{ v: undefined }, { v: 2 }, { v: null }, { v: 1 }]);
    expect(
      orderBy<{ v: number | null | undefined }, unknown>((x) => x.v)(src)().map((x) => x.v),
    ).toEqual([undefined, null, 1, 2]);
    expect(
      orderByDescending<{ v: number | null | undefined }, unknown>((x) => x.v)(src)().map(
        (x) => x.v,
      ),
    ).toEqual([2, 1, undefined, null]);
  });

  it('handles Infinity and -0 keys', () => {
    expect(
      orderBy<number, number>((x) => x)(signal([Infinity, 1, -Infinity, Infinity, -0, 0]))(),
    ).toEqual([-Infinity, -0, 0, 1, Infinity, Infinity]);
    expect(orderByDescending<number, number>((x) => x)(signal([1, Infinity, -Infinity]))()).toEqual(
      [Infinity, 1, -Infinity],
    );
  });

  it('sorts string keys culture-aware, ascending and descending', () => {
    const src = signal(['b', 'B', 'a']);
    expect(orderBy<string, string>((x) => x)(src)()).toEqual(['a', 'b', 'B']);
    expect(orderByDescending<string, string>((x) => x)(src)()).toEqual(['B', 'b', 'a']);
  });

  it('sorts NaN keys first, like .NET', () => {
    expect(orderBy<number, number>((x) => x)(signal([3, NaN, 1, 2]))()).toEqual([NaN, 1, 2, 3]);
  });

  it('accepts a custom comparer', () => {
    const src = signal(['b', 'a', 'C']);
    const ci = (a: string, b: string) => a.localeCompare(b, 'en', { sensitivity: 'base' });
    expect(orderBy<string, string>((s) => s, ci)(src)()).toEqual(['a', 'b', 'C']);
  });

  it('never mutates the source array', () => {
    const items = Object.freeze([3, 1, 2]);
    const sorted = orderBy<number, number>((x) => x)(signal(items));
    expect(sorted()).toEqual([1, 2, 3]);
    expect(items).toEqual([3, 1, 2]);
  });

  it('does not notify downstream when the order is unchanged', () => {
    const src = signal([2, 1]);
    const tracked = trackRuns(orderBy<number, number>((x) => x)(src));
    tracked.read();
    src.set([1, 2]);
    tracked.read();
    expect(tracked.runs).toBe(1);
  });

  it('works with pipe() and from()', () => {
    const src = signal([2, 1, 3]);
    expect(
      pipe(
        src,
        orderBy((x) => x),
      )(),
    ).toEqual([1, 2, 3]);
    expect(from(src).orderBy((x) => x)()).toEqual([1, 2, 3]);
  });
});

describe('orderByDescending', () => {
  it('sorts descending by key', () => {
    expect(orderByDescending<number, number>((x) => x)(signal([1, 3, 2]))()).toEqual([3, 2, 1]);
  });

  it('is stable (equal keys keep SOURCE order, not reversed)', () => {
    expect(
      orderByDescending<P, number>((p) => p.age)(signal(people()))().map((p) => p.name),
    ).toEqual(['C', 'B', 'A', 'D']);
  });

  it('works with from()', () => {
    expect(from(signal([1, 3, 2])).orderByDescending((x) => x)()).toEqual([3, 2, 1]);
  });
});
