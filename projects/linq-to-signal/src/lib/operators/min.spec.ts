import { signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { min } from './min';

describe('min', () => {
  it('returns the smallest number', () => {
    expect(min()(signal([3, 1, 2]))()).toBe(1);
  });

  it('is undefined for an empty sequence', () => {
    expect(min()(signal<number[]>([]))()).toBeUndefined();
  });

  it('uses the selector', () => {
    expect(min<{ age: number }>((u) => u.age)(signal([{ age: 30 }, { age: 20 }]))()).toBe(20);
  });

  it('handles very large arrays (no Math.min(...spread))', () => {
    const big = Array.from({ length: 500_000 }, (_, i) => 500_000 - i);
    expect(min()(signal(big))()).toBe(1);
  });

  it('works with pipe() and from()', () => {
    const src = signal([4, 2]);
    expect(pipe(src, min())()).toBe(2);
    expect(from(src).min()()).toBe(2);
  });

  it('skips null and undefined, like .NET nullable overloads', () => {
    expect(min()(signal([3, null, 1, undefined]))()).toBe(1);
    expect(min()(signal([null, undefined]))()).toBeUndefined();
    expect(min()(signal([null, NaN]))()).toBeNaN();
  });

  it('returns NaN when any value is NaN, wherever it is', () => {
    expect(min()(signal([NaN, 1]))()).toBeNaN();
    expect(min()(signal([1, NaN]))()).toBeNaN();
  });

  it('throws a TypeError on non-number values', () => {
    const bad = signal([1, 'x'] as unknown as number[]);
    expect(() => min()(bad)()).toThrow(TypeError);
  });
});
