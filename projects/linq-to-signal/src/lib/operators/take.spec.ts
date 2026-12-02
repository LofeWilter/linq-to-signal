import { signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { trackRuns } from '../../testing';
import { take } from './take';

describe('take', () => {
  const src = signal([1, 2, 3, 4, 5]);

  it('returns the first n elements', () => {
    expect(take<number>(2)(src)()).toEqual([1, 2]);
  });

  it('returns everything when n is larger than the length', () => {
    expect(take<number>(10)(src)()).toEqual([1, 2, 3, 4, 5]);
  });

  it('returns an empty array for 0 or a negative n', () => {
    expect(take<number>(0)(src)()).toEqual([]);
    expect(take<number>(-2)(src)()).toEqual([]);
  });

  it('accepts a signal as count', () => {
    const n = signal(1);
    const result = take<number>(n)(src);
    expect(result()).toEqual([1]);
    n.set(3);
    expect(result()).toEqual([1, 2, 3]);
  });

  it('does not notify downstream when the taken part is unchanged', () => {
    const items = signal([1, 2, 3]);
    const tracked = trackRuns(take<number>(2)(items));
    tracked.read();
    items.set([1, 2, 99]);
    tracked.read();
    expect(tracked.runs).toBe(1);
  });

  it('works with pipe() and from()', () => {
    expect(pipe(src, take(1))()).toEqual([1]);
    expect(from(src).take(1)()).toEqual([1]);
  });
});
