import { signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { trackRuns } from '../../testing';
import { aggregate } from './aggregate';

describe('aggregate', () => {
  it('folds the sequence starting from the seed', () => {
    expect(aggregate<number, number>(0, (acc, x) => acc + x)(signal([1, 2, 3]))()).toBe(6);
  });

  it('returns the seed for an empty sequence', () => {
    expect(aggregate<number, string>('seed', (acc, x) => acc + x)(signal<number[]>([]))()).toBe(
      'seed',
    );
  });

  it('passes the index', () => {
    const result = aggregate<string, string>('', (acc, x, i) => acc + i + x)(signal(['a', 'b']));
    expect(result()).toBe('0a1b');
  });

  it('gives the same result on every recomputation (seed is not reused as state)', () => {
    const src = signal([1, 2]);
    const total = aggregate<number, number>(10, (acc, x) => acc + x)(src);
    expect(total()).toBe(13);
    src.set([1, 2]);
    expect(total()).toBe(13);
  });

  it('accepts a custom equal option', () => {
    const src = signal([1, 2]);
    const tracked = trackRuns(
      aggregate<number, { total: number }>({ total: 0 }, (acc, x) => ({ total: acc.total + x }), {
        equal: (a, b) => a.total === b.total,
      })(src),
    );
    tracked.read();
    src.set([3]);
    tracked.read();
    expect(tracked.runs).toBe(1);
  });

  it('works with pipe() and from()', () => {
    const src = signal([1, 2, 3]);
    expect(
      pipe(
        src,
        aggregate(1, (acc, x) => acc * x),
      )(),
    ).toBe(6);
    expect(from(src).aggregate('', (acc, x) => acc + x)()).toBe('123');
  });
});
