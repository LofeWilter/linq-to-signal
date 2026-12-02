import { signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { sum } from './sum';

describe('sum', () => {
  it('sums numbers', () => {
    expect(sum()(signal([1, 2, 3]))()).toBe(6);
  });

  it('is 0 for an empty sequence', () => {
    expect(sum()(signal<number[]>([]))()).toBe(0);
  });

  it('sums selector results', () => {
    const lines = signal([
      { price: 2, qty: 3 },
      { price: 5, qty: 1 },
    ]);
    expect(sum<{ price: number; qty: number }>((l) => l.price * l.qty)(lines)()).toBe(11);
  });

  it('works with pipe() and from()', () => {
    const src = signal([1, 2]);
    expect(pipe(src, sum())()).toBe(3);
    expect(from(src).sum()()).toBe(3);
    expect(from(src).sum((x) => x * 10)()).toBe(30);
  });

  it('tracks signals read in the selector', () => {
    const factor = signal(1);
    const total = from(signal([1, 2])).sum((x) => x * factor());
    expect(total()).toBe(3);
    factor.set(10);
    expect(total()).toBe(30);
  });

  it('skips null and undefined, like .NET nullable overloads', () => {
    expect(sum()(signal([1, null, 2, undefined]))()).toBe(3);
    expect(sum()(signal([null, undefined]))()).toBe(0);
    expect(sum<{ v?: number | null }>((x) => x.v)(signal([{ v: 2 }, {}, { v: null }]))()).toBe(2);
  });

  it('throws a TypeError on non-number values', () => {
    const bad = signal(['1', '2'] as unknown as number[]);
    expect(() => sum()(bad)()).toThrow(TypeError);
  });
});
