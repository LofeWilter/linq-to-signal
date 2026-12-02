import { signal } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { singleOrDefault } from './single-or-default';

describe('singleOrDefault', () => {
  it('returns the only element', () => {
    expect(singleOrDefault<number>()(signal([7]))()).toBe(7);
  });

  it('returns the only match', () => {
    expect(singleOrDefault<number>((x) => x > 2)(signal([1, 2, 3]))()).toBe(3);
  });

  it('returns undefined or the default value when nothing matches', () => {
    expect(singleOrDefault<number>()(signal<number[]>([]))()).toBeUndefined();
    expect(singleOrDefault<number>(undefined, -1)(signal<number[]>([]))()).toBe(-1);
    expect(singleOrDefault<number>((x) => x > 5)(signal([1, 2]))()).toBeUndefined();
    expect(singleOrDefault<number>((x) => x > 5, -1)(signal([1, 2]))()).toBe(-1);
  });

  it('throws when there is more than one element', () => {
    const result = singleOrDefault<number>()(signal([1, 2]));
    expect(() => result()).toThrow('singleOrDefault: more than one element');
  });

  it('throws when more than one element matches', () => {
    const result = singleOrDefault<number>((x) => x > 1)(signal([1, 2, 3]));
    expect(() => result()).toThrow('singleOrDefault: more than one element matches');
  });

  it('stops at the second match', () => {
    const predicate = vi.fn((x: number) => x > 1);
    const result = singleOrDefault(predicate)(signal([1, 2, 3, 4, 5]));
    expect(() => result()).toThrow();
    expect(predicate).toHaveBeenCalledTimes(3);
  });

  it('returns a matching element even if that element is undefined', () => {
    const src = signal<(string | undefined)[]>(['a', undefined]);
    expect(
      singleOrDefault<string | undefined>((x) => x === undefined, 'default')(src)(),
    ).toBeUndefined();
    expect(singleOrDefault<string | undefined>(undefined, 'default')(signal([undefined]))()).toBe(
      undefined,
    );
  });

  it('passes the index to the predicate', () => {
    expect(singleOrDefault<string>((_, i) => i === 1)(signal(['a', 'b', 'c']))()).toBe('b');
  });

  it('recovers when the source changes back to a single match', () => {
    const src = signal([1, 2]);
    const result = singleOrDefault<number>()(src);
    expect(() => result()).toThrow();
    src.set([3]);
    expect(result()).toBe(3);
  });

  it('works with pipe() and from()', () => {
    const src = signal([1, 2, 3]);
    expect(
      pipe(
        src,
        singleOrDefault((x) => x === 2),
      )(),
    ).toBe(2);
    expect(from(src).singleOrDefault((x) => x > 2)()).toBe(3);
    expect(from(src).singleOrDefault((x) => x > 5, 0)()).toBe(0);
  });
});
