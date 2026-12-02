import { signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { average } from './average';

describe('average', () => {
  it('returns the mean', () => {
    expect(average()(signal([1, 2, 3, 4]))()).toBe(2.5);
  });

  it('is undefined for an empty sequence (not NaN)', () => {
    expect(average()(signal<number[]>([]))()).toBeUndefined();
  });

  it('uses the selector', () => {
    expect(average<{ v: number }>((x) => x.v)(signal([{ v: 2 }, { v: 4 }]))()).toBe(3);
  });

  it('works with pipe() and from()', () => {
    const src = signal([2, 4]);
    expect(pipe(src, average())()).toBe(3);
    expect(from(src).average()()).toBe(3);
  });

  it('reacts to source changes', () => {
    const src = signal([2]);
    const avg = average()(src);
    expect(avg()).toBe(2);
    src.set([2, 4, 6]);
    expect(avg()).toBe(4);
  });

  it('skips null and undefined without counting them, like .NET nullable overloads', () => {
    expect(average()(signal([2, null, 4, undefined]))()).toBe(3);
    expect(average()(signal([null, undefined]))()).toBeUndefined();
  });

  it('handles a zero sum', () => {
    expect(average()(signal([-1, 1]))()).toBe(0);
  });

  it('throws a TypeError on non-number values', () => {
    const bad = signal([1, '2'] as unknown as number[]);
    expect(() => average()(bad)()).toThrow(TypeError);
  });
});
