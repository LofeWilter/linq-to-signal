import { signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { contains } from './contains';

describe('contains', () => {
  it('finds a value', () => {
    expect(contains(2)(signal([1, 2]))()).toBe(true);
    expect(contains(3)(signal([1, 2]))()).toBe(false);
  });

  it('uses SameValueZero by default (NaN is found, 0 equals -0)', () => {
    expect(contains(NaN)(signal([1, NaN]))()).toBe(true);
    expect(contains(-0)(signal([0]))()).toBe(true);
  });

  it('compares objects by reference by default', () => {
    const a = { id: 1 };
    expect(contains(a)(signal([a]))()).toBe(true);
    expect(contains({ id: 1 })(signal([a]))()).toBe(false);
  });

  it('accepts a custom equality comparer', () => {
    const byId = (x: { id: number }, y: { id: number }) => x.id === y.id;
    expect(contains({ id: 1 }, byId)(signal([{ id: 1 }]))()).toBe(true);
  });

  it('works with pipe() and from()', () => {
    const src = signal(['a', 'b']);
    expect(pipe(src, contains('b'))()).toBe(true);
    expect(from(src).contains('z')()).toBe(false);
  });

  it('reacts to source changes', () => {
    const src = signal([1]);
    const has2 = contains(2)(src);
    expect(has2()).toBe(false);
    src.update((xs) => [...xs, 2]);
    expect(has2()).toBe(true);
  });
});
