import { signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { except } from './except';

describe('except', () => {
  it('returns distinct elements not present in the other sequence', () => {
    expect(except(signal([2]))(signal([1, 2, 3, 1]))()).toEqual([1, 3]);
  });

  it('reacts to both sources', () => {
    const selected = signal([1, 2, 3]);
    const removed = signal<number[]>([]);
    const result = except(removed)(selected);
    expect(result()).toEqual([1, 2, 3]);
    removed.set([1, 3]);
    expect(result()).toEqual([2]);
  });

  it('works with pipe() and from()', () => {
    const a = signal(['a', 'b']);
    const b = signal(['a']);
    expect(pipe(a, except(b))()).toEqual(['b']);
    expect(from(a).except(b)()).toEqual(['b']);
  });
});
