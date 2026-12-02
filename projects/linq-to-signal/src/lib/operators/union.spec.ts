import { signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { union } from './union';

describe('union', () => {
  it('returns distinct elements of both, first sequence first', () => {
    expect(union(signal([3, 4, 1]))(signal([1, 2, 1]))()).toEqual([1, 2, 3, 4]);
  });

  it('reacts to both sources', () => {
    const a = signal([1]);
    const b = signal([1]);
    const result = union(b)(a);
    expect(result()).toEqual([1]);
    b.set([1, 5]);
    expect(result()).toEqual([1, 5]);
  });

  it('works with pipe() and from()', () => {
    const a = signal(['x']);
    const b = signal(['x', 'y']);
    expect(pipe(a, union(b))()).toEqual(['x', 'y']);
    expect(from(a).union(b)()).toEqual(['x', 'y']);
  });
});
