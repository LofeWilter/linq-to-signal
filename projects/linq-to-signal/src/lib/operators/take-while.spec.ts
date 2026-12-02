import { signal } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { trackRuns } from '../../testing';
import { takeWhile } from './take-while';

describe('takeWhile', () => {
  it('takes elements until the predicate fails', () => {
    expect(takeWhile<number>((x) => x < 3)(signal([1, 2, 3, 1]))()).toEqual([1, 2]);
  });

  it('stops at the first failure (later matches are ignored)', () => {
    expect(takeWhile<number>((x) => x < 3)(signal([5, 1, 2]))()).toEqual([]);
  });

  it('passes the index', () => {
    expect(takeWhile<string>((_, i) => i < 2)(signal(['a', 'b', 'c']))()).toEqual(['a', 'b']);
  });

  it('does not call the predicate after the first failure', () => {
    const predicate = vi.fn((x: number) => x < 2);
    takeWhile(predicate)(signal([1, 2, 3, 4]))();
    expect(predicate).toHaveBeenCalledTimes(2);
  });

  it('works with pipe() and from()', () => {
    const src = signal([1, 2, 3]);
    expect(
      pipe(
        src,
        takeWhile((x) => x < 2),
      )(),
    ).toEqual([1]);
    expect(from(src).takeWhile((x) => x < 3)()).toEqual([1, 2]);
  });

  it('reacts and keeps downstream quiet when unchanged', () => {
    const src = signal([1, 2, 9]);
    const tracked = trackRuns(takeWhile<number>((x) => x < 5)(src));
    expect(tracked.read()).toEqual([1, 2]);
    src.set([1, 2, 7, 1]);
    tracked.read();
    expect(tracked.runs).toBe(1);
    src.set([1]);
    expect(tracked.read()).toEqual([1]);
  });
});
