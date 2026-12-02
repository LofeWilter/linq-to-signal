import { signal } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { trackRuns } from '../../testing';
import { count } from './count';

describe('count', () => {
  it('counts all elements', () => {
    expect(count<number>()(signal([1, 2, 3]))()).toBe(3);
    expect(count<number>()(signal<number[]>([]))()).toBe(0);
  });

  it('counts matching elements', () => {
    expect(count<number>((x) => x > 1)(signal([1, 2, 3]))()).toBe(2);
  });

  it('passes the index', () => {
    expect(count<string>((_, i) => i % 2 === 0)(signal(['a', 'b', 'c']))()).toBe(2);
  });

  it('does not notify downstream when the count is unchanged', () => {
    const src = signal([1, 2]);
    const tracked = trackRuns(count<number>()(src));
    tracked.read();
    src.set([3, 4]);
    tracked.read();
    expect(tracked.runs).toBe(1);
  });

  it('does not allocate a filtered array just to count it', () => {
    const filterSpy = vi.spyOn(Array.prototype, 'filter');
    count<number>((x) => x > 1)(signal([1, 2, 3]))();
    expect(filterSpy).not.toHaveBeenCalled();
    filterSpy.mockRestore();
  });

  it('works with pipe() and from()', () => {
    const src = signal([1, 2, 3]);
    expect(pipe(src, count())()).toBe(3);
    expect(from(src).count((x) => x === 2)()).toBe(1);
  });
});
