import { signal } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { all } from './all';

describe('all', () => {
  it('true when every element matches', () => {
    expect(all<number>((x) => x > 0)(signal([1, 2]))()).toBe(true);
    expect(all<number>((x) => x > 1)(signal([1, 2]))()).toBe(false);
  });

  it('is true for an empty sequence (vacuous truth)', () => {
    expect(all<number>(() => false)(signal<number[]>([]))()).toBe(true);
  });

  it('stops at the first failure', () => {
    const predicate = vi.fn((x: number) => x < 2);
    all(predicate)(signal([1, 2, 3]))();
    expect(predicate).toHaveBeenCalledTimes(2);
  });

  it('tracks signals read inside the predicate', () => {
    const limit = signal(10);
    const result = all<number>((x) => x < limit())(signal([1, 5]));
    expect(result()).toBe(true);
    limit.set(3);
    expect(result()).toBe(false);
  });

  it('works with pipe() and from()', () => {
    const src = signal([2, 4]);
    expect(
      pipe(
        src,
        all((x) => x % 2 === 0),
      )(),
    ).toBe(true);
    expect(from(src).all((x) => x > 2)()).toBe(false);
  });
});
