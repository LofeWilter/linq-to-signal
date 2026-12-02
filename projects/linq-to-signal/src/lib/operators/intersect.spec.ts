import { signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { intersect } from './intersect';

describe('intersect', () => {
  it('returns distinct elements present in both, in first-sequence order', () => {
    expect(intersect(signal([3, 2, 9]))(signal([1, 2, 3, 2]))()).toEqual([2, 3]);
  });

  it('is empty when nothing is shared', () => {
    expect(intersect(signal([9]))(signal([1]))()).toEqual([]);
  });

  it('reacts to both sources', () => {
    const a = signal([1, 2]);
    const b = signal([2]);
    const result = intersect(b)(a);
    expect(result()).toEqual([2]);
    b.set([1, 2]);
    expect(result()).toEqual([1, 2]);
  });

  it('works with pipe() and from()', () => {
    const a = signal([1, 2]);
    const b = signal([2]);
    expect(pipe(a, intersect(b))()).toEqual([2]);
    expect(from(a).intersect(b)()).toEqual([2]);
  });
});
