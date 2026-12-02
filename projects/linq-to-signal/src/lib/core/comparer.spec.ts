import { describe, expect, it } from 'vitest';
import { asc, defaultCompare, desc } from './comparer';

describe('defaultCompare', () => {
  it('orders numbers, strings and dates by value', () => {
    expect([10, 9, 100].sort(defaultCompare)).toEqual([9, 10, 100]);
    expect(['b', 'a'].sort(defaultCompare)).toEqual(['a', 'b']);
    expect(defaultCompare(new Date(1), new Date(2))).toBe(-1);
  });

  it('puts null and undefined first, like .NET', () => {
    expect([1, null, 0].sort(defaultCompare)).toEqual([null, 0, 1]);
    expect(defaultCompare(undefined, 0)).toBe(-1);
    expect(defaultCompare(null, undefined)).toBe(0);
  });

  it('treats NaN as smaller than every other number, like .NET', () => {
    expect([3, NaN, 1, 2].sort(defaultCompare)).toEqual([NaN, 1, 2, 3]);
    expect(defaultCompare(NaN, NaN)).toBe(0);
    expect(defaultCompare(NaN, -Infinity)).toBe(-1);
    expect(defaultCompare(null, NaN)).toBe(-1);
    expect(defaultCompare(new Date(NaN), new Date(0))).toBe(-1);
  });

  it('compares strings culture-aware, not by code unit', () => {
    expect(['b', 'B', 'a', 'é', 'e'].sort(defaultCompare)).toEqual(['a', 'b', 'B', 'e', 'é']);
    expect(defaultCompare('a', 'B')).toBe(-1);
  });
});

describe('asc / desc', () => {
  it('build sort specs', () => {
    expect(asc((x: number) => x).descending).toBe(false);
    expect(desc((x: number) => x).descending).toBe(true);
  });
});
