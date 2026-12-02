import { signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { trackRuns } from '../../testing';
import { skipLast, takeLast } from './take-last-skip-last';

describe('takeLast / skipLast', () => {
  const src = signal([1, 2, 3, 4, 5]);

  it('takes / skips the last n elements', () => {
    expect(takeLast<number>(2)(src)()).toEqual([4, 5]);
    expect(skipLast<number>(2)(src)()).toEqual([1, 2, 3]);
  });

  it('handles 0 (takeLast gives [], not the slice(-0) whole array)', () => {
    expect(takeLast<number>(0)(src)()).toEqual([]);
    expect(skipLast<number>(0)(src)()).toEqual([1, 2, 3, 4, 5]);
  });

  it('treats negative and NaN counts as 0', () => {
    expect(takeLast<number>(-2)(src)()).toEqual([]);
    expect(takeLast<number>(NaN)(src)()).toEqual([]);
    expect(skipLast<number>(-2)(src)()).toEqual([1, 2, 3, 4, 5]);
    expect(skipLast<number>(NaN)(src)()).toEqual([1, 2, 3, 4, 5]);
  });

  it('truncates fractional counts', () => {
    expect(takeLast<number>(2.9)(src)()).toEqual([4, 5]);
    expect(skipLast<number>(2.9)(src)()).toEqual([1, 2, 3]);
    expect(takeLast<number>(0.5)(src)()).toEqual([]);
  });

  it('handles a count larger than the length', () => {
    expect(takeLast<number>(10)(src)()).toEqual([1, 2, 3, 4, 5]);
    expect(skipLast<number>(10)(src)()).toEqual([]);
    expect(takeLast<number>(Infinity)(src)()).toEqual([1, 2, 3, 4, 5]);
    expect(skipLast<number>(Infinity)(src)()).toEqual([]);
  });

  it('returns [] for an empty sequence', () => {
    const empty = signal<number[]>([]);
    expect(takeLast<number>(2)(empty)()).toEqual([]);
    expect(skipLast<number>(2)(empty)()).toEqual([]);
  });

  it('accepts a signal as count', () => {
    const n = signal(1);
    const last = takeLast<number>(n)(src);
    const rest = skipLast<number>(n)(src);
    expect(last()).toEqual([5]);
    expect(rest()).toEqual([1, 2, 3, 4]);
    n.set(3);
    expect(last()).toEqual([3, 4, 5]);
    expect(rest()).toEqual([1, 2]);
  });

  it('does not notify downstream when the taken part is unchanged', () => {
    const items = signal([1, 2, 3]);
    const tracked = trackRuns(takeLast<number>(2)(items));
    tracked.read();
    items.set([99, 2, 3]);
    tracked.read();
    expect(tracked.runs).toBe(1);
  });

  it('works with pipe() and from()', () => {
    expect(pipe(src, takeLast(1))()).toEqual([5]);
    expect(pipe(src, skipLast(4))()).toEqual([1]);
    expect(from(src).takeLast(1)()).toEqual([5]);
    expect(from(src).skipLast(4)()).toEqual([1]);
  });
});
