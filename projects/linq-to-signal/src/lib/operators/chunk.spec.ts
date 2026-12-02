import { signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { trackRuns } from '../../testing';
import { chunk } from './chunk';

describe('chunk', () => {
  it('splits into chunks, the last one shorter', () => {
    expect(chunk<number>(2)(signal([1, 2, 3, 4, 5]))()).toEqual([[1, 2], [3, 4], [5]]);
  });

  it('does not add an empty trailing chunk for an exact multiple', () => {
    expect(chunk<number>(2)(signal([1, 2, 3, 4]))()).toEqual([
      [1, 2],
      [3, 4],
    ]);
  });

  it('returns one chunk when size is larger than the length', () => {
    expect(chunk<number>(10)(signal([1, 2]))()).toEqual([[1, 2]]);
  });

  it('returns [] for an empty sequence', () => {
    expect(chunk<number>(3)(signal<number[]>([]))()).toEqual([]);
  });

  it.each([0, -1, NaN, 1.5, Infinity])('throws a RangeError for size %s', (size) => {
    const result = chunk<number>(size)(signal([1, 2, 3]));
    expect(() => result()).toThrow(RangeError);
    expect(() => result()).toThrow(`chunk: size must be an integer >= 1, got ${size}`);
  });

  it('accepts a signal as size', () => {
    const size = signal(2);
    const result = chunk<number>(size)(signal([1, 2, 3]));
    expect(result()).toEqual([[1, 2], [3]]);
    size.set(1);
    expect(result()).toEqual([[1], [2], [3]]);
  });

  it('recovers after an invalid signal size becomes valid', () => {
    const size = signal(0);
    const result = chunk<number>(size)(signal([1, 2]));
    expect(() => result()).toThrow(RangeError);
    size.set(2);
    expect(result()).toEqual([[1, 2]]);
  });

  it('does not notify downstream when the chunks are unchanged', () => {
    const src = signal([1, 2, 3]);
    const tracked = trackRuns(chunk<number>(2)(src));
    tracked.read();
    src.set([1, 2, 3]); // new array, same content
    tracked.read();
    expect(tracked.runs).toBe(1);
  });

  it('notifies downstream when a chunk changes', () => {
    const src = signal([1, 2, 3]);
    const tracked = trackRuns(chunk<number>(2)(src));
    tracked.read();
    src.set([1, 2, 4]);
    expect(tracked.read()).toEqual([[1, 2], [4]]);
    expect(tracked.runs).toBe(2);
  });

  it('does not mutate the source array', () => {
    const items = Object.freeze([1, 2, 3]);
    expect(chunk<number>(2)(signal(items))()).toEqual([[1, 2], [3]]);
  });

  it('works with pipe() and from()', () => {
    const src = signal([1, 2, 3]);
    expect(pipe(src, chunk(2))()).toEqual([[1, 2], [3]]);
    expect(
      from(src)
        .chunk(2)
        .select((row) => row.length)(),
    ).toEqual([2, 1]);
  });
});
