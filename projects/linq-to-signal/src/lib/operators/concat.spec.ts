import { signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { concat } from './concat';

describe('concat', () => {
  it('appends the other sequence', () => {
    expect(concat(signal([3, 1]))(signal([1, 2]))()).toEqual([1, 2, 3, 1]);
  });

  it('reacts to BOTH sources', () => {
    const a = signal([1]);
    const b = signal([2]);
    const result = concat(b)(a);
    expect(result()).toEqual([1, 2]);
    b.set([2, 3]);
    expect(result()).toEqual([1, 2, 3]);
    a.set([]);
    expect(result()).toEqual([2, 3]);
  });

  it('works with pipe() and from()', () => {
    const a = signal(['a']);
    const b = signal(['b']);
    expect(pipe(a, concat(b))()).toEqual(['a', 'b']);
    expect(from(a).concat(b)()).toEqual(['a', 'b']);
  });
});
