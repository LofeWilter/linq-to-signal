import { signal } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { trackRuns } from '../../testing';
import { any } from './any';

describe('any', () => {
  it('without a predicate: true when not empty', () => {
    expect(any<number>()(signal([1]))()).toBe(true);
    expect(any<number>()(signal<number[]>([]))()).toBe(false);
  });

  it('with a predicate: true when any element matches', () => {
    expect(any<number>((x) => x > 2)(signal([1, 3]))()).toBe(true);
    expect(any<number>((x) => x > 5)(signal([1, 3]))()).toBe(false);
  });

  it('stops at the first match', () => {
    const predicate = vi.fn((x: number) => x === 2);
    any(predicate)(signal([1, 2, 3, 4]))();
    expect(predicate).toHaveBeenCalledTimes(2);
  });

  it('does not notify downstream when the answer is unchanged', () => {
    const src = signal([1, 5]);
    const tracked = trackRuns(any<number>((x) => x > 2)(src));
    tracked.read();
    src.set([7]);
    tracked.read();
    expect(tracked.runs).toBe(1);
  });

  it('works with pipe() and from()', () => {
    const src = signal([1, 2]);
    expect(
      pipe(
        src,
        any((x) => x === 2),
      )(),
    ).toBe(true);
    expect(from(src).any()()).toBe(true);
  });
});
