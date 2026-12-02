import { signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { lastOrDefault } from './last-or-default';

describe('lastOrDefault', () => {
  it('returns the last element', () => {
    expect(lastOrDefault<number>()(signal([7, 8]))()).toBe(8);
  });

  it('returns the last matching element', () => {
    expect(lastOrDefault<number>((x) => x < 9)(signal([7, 8, 9]))()).toBe(8);
  });

  it('returns undefined or the default value when nothing matches', () => {
    expect(lastOrDefault<number>()(signal<number[]>([]))()).toBeUndefined();
    expect(lastOrDefault<number>(undefined, -1)(signal<number[]>([]))()).toBe(-1);
  });

  it('returns a matching element even if that element is undefined', () => {
    const src = signal<(string | undefined)[]>(['a', undefined]);
    expect(lastOrDefault<string | undefined>(undefined, 'default')(src)()).toBeUndefined();
  });

  it('without a predicate, returns a null last element instead of the default', () => {
    expect(lastOrDefault<string | null>(undefined, 'default')(signal(['a', null]))()).toBeNull();
  });

  it('passes the original index to the predicate', () => {
    expect(lastOrDefault<string>((_, i) => i === 1)(signal(['a', 'b', 'c']))()).toBe('b');
  });

  it('works with pipe() and from()', () => {
    const src = signal([1, 2, 3]);
    expect(
      pipe(
        src,
        lastOrDefault((x) => x < 3),
      )(),
    ).toBe(2);
    expect(from(src).lastOrDefault()()).toBe(3);
  });
});
