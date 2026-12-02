import { describe, expect, it } from 'vitest';
import { mapEqual, sameValueZero, setEqual, shallowArrayEqual } from './equality';

describe('shallowArrayEqual', () => {
  it('compares length and elements by Object.is', () => {
    const a = { id: 1 };
    expect(shallowArrayEqual([1, a], [1, a])).toBe(true);
    expect(shallowArrayEqual([1, { id: 1 }], [1, { id: 1 }])).toBe(false);
    expect(shallowArrayEqual([1], [1, 2])).toBe(false);
    expect(shallowArrayEqual([NaN], [NaN])).toBe(true);
  });

  it('compares elements with a custom itemEqual', () => {
    const pairEqual = (x: readonly number[], y: readonly number[]) => shallowArrayEqual(x, y);
    expect(shallowArrayEqual([[1, 2]], [[1, 2]], pairEqual)).toBe(true);
    expect(shallowArrayEqual([[1, 2]], [[1, 3]], pairEqual)).toBe(false);
    expect(shallowArrayEqual([[1, 2]], [[1, 2]])).toBe(false);
  });
});

describe('sameValueZero', () => {
  it('is === except that NaN equals NaN', () => {
    expect(sameValueZero(1, 1)).toBe(true);
    expect(sameValueZero('a', 'a')).toBe(true);
    expect(sameValueZero(NaN, NaN)).toBe(true);
    expect(sameValueZero(0, -0)).toBe(true);
    expect(sameValueZero(1, '1')).toBe(false);
    expect(sameValueZero(NaN, 'NaN')).toBe(false);
    expect(sameValueZero({}, {})).toBe(false);
    expect(sameValueZero(null, undefined)).toBe(false);
  });
});

describe('mapEqual', () => {
  it('compares size, keys and values in iteration order', () => {
    const a = { id: 1 };
    expect(mapEqual(new Map([[1, a]]), new Map([[1, a]]))).toBe(true);
    expect(mapEqual(new Map([[1, a]]), new Map([[1, { id: 1 }]]))).toBe(false);
    expect(mapEqual(new Map([[1, 'a']]), new Map([[2, 'a']]))).toBe(false);
    expect(mapEqual(new Map([[1, 'a']]), new Map<number, string>())).toBe(false);
    expect(mapEqual(new Map([[NaN, 'a']]), new Map([[NaN, 'a']]))).toBe(true);
  });

  it('is order-sensitive', () => {
    const ab = new Map([
      ['a', 1],
      ['b', 2],
    ]);
    const ba = new Map([
      ['b', 2],
      ['a', 1],
    ]);
    expect(mapEqual(ab, ba)).toBe(false);
  });

  it('compares values with a custom valueEqual', () => {
    const groups = (xs: number[]) => new Map([['k', xs]]);
    expect(mapEqual(groups([1, 2]), groups([1, 2]))).toBe(false);
    expect(mapEqual(groups([1, 2]), groups([1, 2]), (x, y) => shallowArrayEqual(x, y))).toBe(true);
  });
});

describe('setEqual', () => {
  it('compares size and membership, ignoring order', () => {
    expect(setEqual(new Set([1, 2]), new Set([2, 1]))).toBe(true);
    expect(setEqual(new Set([1, 2]), new Set([1, 3]))).toBe(false);
    expect(setEqual(new Set([1]), new Set([1, 2]))).toBe(false);
    expect(setEqual(new Set([NaN]), new Set([NaN]))).toBe(true);
    expect(setEqual(new Set([{}]), new Set([{}]))).toBe(false);
  });
});
