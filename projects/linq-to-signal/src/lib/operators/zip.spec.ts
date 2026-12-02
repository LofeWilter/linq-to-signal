import { signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { trackRuns } from '../../testing';
import { zip } from './zip';

describe('zip', () => {
  it('pairs elements into tuples by default', () => {
    expect(zip<string, number>(signal([1, 2]))(signal(['a', 'b']))()).toEqual([
      ['a', 1],
      ['b', 2],
    ]);
  });

  it('uses the selector', () => {
    const result = zip<string, number, string>(signal([1, 2]), (s, n, i) => `${i}:${s}${n}`);
    expect(result(signal(['a', 'b']))()).toEqual(['0:a1', '1:b2']);
  });

  it('stops at the shorter sequence', () => {
    expect(zip<number, number>(signal([1]))(signal([1, 2, 3]))()).toHaveLength(1);
    expect(zip<number, number>(signal([1, 2, 3]))(signal([1]))()).toHaveLength(1);
  });

  it('reacts to both sources', () => {
    const a = signal([1]);
    const b = signal([10, 20]);
    const sums = zip<number, number, number>(b, (x, y) => x + y)(a);
    expect(sums()).toEqual([11]);
    a.set([1, 2]);
    expect(sums()).toEqual([11, 22]);
  });

  it('works with pipe() and from()', () => {
    const a = signal([1, 2]);
    const b = signal([3, 4]);
    expect(
      pipe(
        a,
        zip(b, (x, y) => x * y),
      )(),
    ).toEqual([3, 8]);
    expect(from(a).zip(b)()).toEqual([
      [1, 3],
      [2, 4],
    ]);
  });

  it('does not notify downstream when the tuples are unchanged', () => {
    const a = signal([1, 2]);
    const b = signal(['x', 'y']);
    const tracked = trackRuns(zip<number, string>(b)(a));
    tracked.read();
    a.set([1, 2]);
    tracked.read();
    expect(tracked.runs).toBe(1);
  });
});
