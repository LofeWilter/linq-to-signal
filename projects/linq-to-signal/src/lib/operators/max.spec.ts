import { signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { max } from './max';

describe('max', () => {
  it('returns the largest number', () => {
    expect(max()(signal([3, 1, 2]))()).toBe(3);
  });

  it('is undefined for an empty sequence', () => {
    expect(max()(signal<number[]>([]))()).toBeUndefined();
  });

  it('handles negative numbers', () => {
    expect(max()(signal([-5, -2, -9]))()).toBe(-2);
  });

  it('uses the selector', () => {
    expect(max<{ age: number }>((u) => u.age)(signal([{ age: 30 }, { age: 20 }]))()).toBe(30);
  });

  it('handles very large arrays (no Math.max(...spread))', () => {
    const big = Array.from({ length: 500_000 }, (_, i) => i);
    expect(max()(signal(big))()).toBe(499_999);
  });

  it('works with pipe() and from()', () => {
    const src = signal([4, 2]);
    expect(pipe(src, max())()).toBe(4);
    expect(from(src).max((x) => -x)()).toBe(-2);
  });

  it('ignores NaN unless every value is NaN, like .NET', () => {
    expect(max()(signal([NaN, 1]))()).toBe(1);
    expect(max()(signal([1, NaN, 3]))()).toBe(3);
    expect(max()(signal([NaN, NaN]))()).toBeNaN();
  });

  it('skips null and undefined, like .NET nullable overloads', () => {
    expect(max()(signal([1, null, 3, undefined]))()).toBe(3);
    expect(max()(signal([null, undefined]))()).toBeUndefined();
    expect(max<{ v?: number }>((x) => x.v)(signal([{ v: 2 }, {}]))()).toBe(2);
  });

  it('throws a TypeError on non-number values', () => {
    const bad = signal([1, 'x'] as unknown as number[]);
    expect(() => max()(bad)()).toThrow(TypeError);
  });
});
