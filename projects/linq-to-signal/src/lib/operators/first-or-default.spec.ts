import { signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { trackRuns } from '../../testing';
import { firstOrDefault } from './first-or-default';

describe('firstOrDefault', () => {
  it('returns the first element', () => {
    expect(firstOrDefault<number>()(signal([7, 8]))()).toBe(7);
  });

  it('returns the first matching element', () => {
    expect(firstOrDefault<number>((x) => x > 7)(signal([7, 8, 9]))()).toBe(8);
  });

  it('returns undefined when nothing matches', () => {
    expect(firstOrDefault<number>()(signal<number[]>([]))()).toBeUndefined();
    expect(firstOrDefault<number>((x) => x > 100)(signal([1]))()).toBeUndefined();
  });

  it('returns the default value when nothing matches', () => {
    expect(firstOrDefault<number>(undefined, -1)(signal<number[]>([]))()).toBe(-1);
    expect(firstOrDefault<number>((x) => x > 100, 0)(signal([1]))()).toBe(0);
  });

  it('returns a matching element even if that element is undefined', () => {
    const src = signal<(string | undefined)[]>([undefined, 'a']);
    expect(firstOrDefault<string | undefined>((_, i) => i === 0, 'default')(src)()).toBeUndefined();
  });

  it('without a predicate, returns a null/undefined first element instead of the default', () => {
    expect(firstOrDefault<string | null>(undefined, 'default')(signal([null, 'a']))()).toBeNull();
    expect(
      firstOrDefault<string | undefined>(undefined, 'default')(signal([undefined, 'a']))(),
    ).toBeUndefined();
  });

  it('does not notify downstream when the first element stays the same', () => {
    const src = signal([1, 2]);
    const tracked = trackRuns(firstOrDefault<number>()(src));
    tracked.read();
    src.set([1, 3, 4]);
    tracked.read();
    expect(tracked.runs).toBe(1);
  });

  it('works with pipe() and from()', () => {
    const src = signal([1, 2, 3]);
    expect(
      pipe(
        src,
        firstOrDefault((x) => x > 1),
      )(),
    ).toBe(2);
    expect(from(src).firstOrDefault()()).toBe(1);
    expect(from(src).firstOrDefault((x) => x > 5, 0)()).toBe(0);
  });
});
