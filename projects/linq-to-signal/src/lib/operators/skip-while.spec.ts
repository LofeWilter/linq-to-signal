import { signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { trackRuns } from '../../testing';
import { skipWhile } from './skip-while';

describe('skipWhile', () => {
  it('skips while the predicate holds, then returns the rest', () => {
    expect(skipWhile<number>((x) => x < 3)(signal([1, 2, 3, 1]))()).toEqual([3, 1]);
  });

  it('returns everything when the first element fails', () => {
    expect(skipWhile<number>((x) => x < 3)(signal([5, 1]))()).toEqual([5, 1]);
  });

  it('returns an empty array when every element matches', () => {
    expect(skipWhile<number>(() => true)(signal([1, 2]))()).toEqual([]);
  });

  it('passes the index', () => {
    expect(skipWhile<string>((_, i) => i < 1)(signal(['a', 'b']))()).toEqual(['b']);
  });

  it('works with pipe() and from()', () => {
    const src = signal([1, 2, 3]);
    expect(
      pipe(
        src,
        skipWhile((x) => x < 2),
      )(),
    ).toEqual([2, 3]);
    expect(from(src).skipWhile((x) => x < 3)()).toEqual([3]);
  });

  it('does not notify downstream when unchanged', () => {
    const src = signal([1, 5, 6]);
    const tracked = trackRuns(skipWhile<number>((x) => x < 5)(src));
    tracked.read();
    src.set([0, 1, 5, 6]);
    tracked.read();
    expect(tracked.runs).toBe(1);
  });
});
