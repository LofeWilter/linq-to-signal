import { signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { elementAtOrDefault } from './element-at-or-default';

describe('elementAtOrDefault', () => {
  const src = signal(['a', 'b', 'c']);

  it('returns the element at an index', () => {
    expect(elementAtOrDefault<string>(0)(src)()).toBe('a');
    expect(elementAtOrDefault<string>(2)(src)()).toBe('c');
  });

  it('treats a negative index as out of range, like .NET', () => {
    expect(elementAtOrDefault<string>(-1)(src)()).toBeUndefined();
    expect(elementAtOrDefault(-1, 'z')(src)()).toBe('z');
  });

  it('returns undefined when out of range, in both directions', () => {
    expect(elementAtOrDefault<string>(3)(src)()).toBeUndefined();
    expect(elementAtOrDefault<string>(-4)(src)()).toBeUndefined();
    expect(elementAtOrDefault<string>(0)(signal<string[]>([]))()).toBeUndefined();
  });

  it('returns the default value when out of range', () => {
    expect(elementAtOrDefault(3, 'z')(src)()).toBe('z');
    expect(elementAtOrDefault(-4, 'z')(src)()).toBe('z');
    expect(elementAtOrDefault(Infinity, 'z')(src)()).toBe('z');
  });

  it('truncates fractional indexes and treats NaN as 0', () => {
    expect(elementAtOrDefault<string>(1.9)(src)()).toBe('b');
    expect(elementAtOrDefault<string>(-0.5)(src)()).toBe('a');
    expect(elementAtOrDefault<string>(NaN)(src)()).toBe('a');
  });

  it('returns an undefined or null element as is, not the default', () => {
    const items = signal<(string | null | undefined)[]>(['a', undefined, null]);
    expect(elementAtOrDefault<string | null | undefined>(1, 'default')(items)()).toBeUndefined();
    expect(elementAtOrDefault<string | null | undefined>(2, 'default')(items)()).toBeNull();
  });

  it('accepts a signal as index', () => {
    const index = signal(0);
    const result = elementAtOrDefault<string>(index)(src);
    expect(result()).toBe('a');
    index.set(2);
    expect(result()).toBe('c');
    index.set(5);
    expect(result()).toBeUndefined();
  });

  it('reacts to source changes', () => {
    const items = signal([1, 2]);
    const second = elementAtOrDefault<number>(1)(items);
    expect(second()).toBe(2);
    items.set([1]);
    expect(second()).toBeUndefined();
  });

  it('works with pipe() and from()', () => {
    expect(pipe(src, elementAtOrDefault(1))()).toBe('b');
    expect(from(src).elementAtOrDefault(2)()).toBe('c');
    expect(from(src).elementAtOrDefault(9, 'z')()).toBe('z');
  });
});
