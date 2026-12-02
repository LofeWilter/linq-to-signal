import { signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { trackRuns } from '../../testing';
import { reverse } from './reverse';

describe('reverse', () => {
  it('reverses the order', () => {
    expect(reverse<number>()(signal([1, 2, 3]))()).toEqual([3, 2, 1]);
  });

  it('returns [] for an empty sequence', () => {
    expect(reverse<number>()(signal<number[]>([]))()).toEqual([]);
  });

  it('does not mutate the source array', () => {
    const items = Object.freeze([1, 2, 3]);
    expect(reverse<number>()(signal(items))()).toEqual([3, 2, 1]);
    expect(items).toEqual([1, 2, 3]);
  });

  it('reacts to source changes', () => {
    const src = signal([1, 2]);
    const reversed = reverse<number>()(src);
    expect(reversed()).toEqual([2, 1]);
    src.set([1, 2, 3]);
    expect(reversed()).toEqual([3, 2, 1]);
  });

  it('does not notify downstream when the reversed result is unchanged', () => {
    const src = signal([1, 2]);
    const tracked = trackRuns(reverse<number>()(src));
    tracked.read();
    src.set([1, 2]); // new array, same content
    tracked.read();
    expect(tracked.runs).toBe(1);
  });

  it('works with pipe() and from()', () => {
    const src = signal([2, 3, 1]);
    expect(pipe(src, reverse())()).toEqual([1, 3, 2]);
    expect(from(src).reverse()()).toEqual([1, 3, 2]);
    expect(
      from(src)
        .orderBy((x) => x)
        .reverse()(),
    ).toEqual([3, 2, 1]);
  });
});
