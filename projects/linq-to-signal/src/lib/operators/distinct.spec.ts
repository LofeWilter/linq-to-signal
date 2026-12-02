import { signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { trackRuns } from '../../testing';
import { distinct } from './distinct';

describe('distinct', () => {
  it('removes duplicates keeping the first occurrence order', () => {
    expect(distinct<number>()(signal([3, 1, 3, 2, 1]))()).toEqual([3, 1, 2]);
  });

  it('uses SameValueZero (NaN dedupes)', () => {
    expect(distinct<number>()(signal([NaN, NaN, 1]))()).toEqual([NaN, 1]);
  });

  it('compares objects by reference', () => {
    const a = { id: 1 };
    expect(distinct()(signal([a, a, { id: 1 }]))()).toHaveLength(2);
  });

  it('does not notify downstream when the distinct set is unchanged', () => {
    const src = signal([1, 2]);
    const tracked = trackRuns(distinct<number>()(src));
    tracked.read();
    src.set([1, 1, 2, 2]);
    tracked.read();
    expect(tracked.runs).toBe(1);
  });

  it('works with pipe() and from()', () => {
    const src = signal(['a', 'a']);
    expect(pipe(src, distinct())()).toEqual(['a']);
    expect(from(src).distinct()()).toEqual(['a']);
  });
});
