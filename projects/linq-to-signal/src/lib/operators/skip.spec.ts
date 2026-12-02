import { computed, signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { trackRuns } from '../../testing';
import { skip } from './skip';
import { take } from './take';

describe('skip', () => {
  const src = signal([1, 2, 3, 4, 5]);

  it('skips the first n elements', () => {
    expect(skip<number>(2)(src)()).toEqual([3, 4, 5]);
  });

  it('returns an empty array when n is larger than the length', () => {
    expect(skip<number>(10)(src)()).toEqual([]);
  });

  it('returns everything for 0 or a negative n', () => {
    expect(skip<number>(0)(src)()).toEqual([1, 2, 3, 4, 5]);
    expect(skip<number>(-1)(src)()).toEqual([1, 2, 3, 4, 5]);
  });

  it('accepts a signal as count (paging)', () => {
    const page = signal(0);
    const pageSize = 2;
    const offset = computed(() => page() * pageSize);
    const current = pipe(src, skip(offset), take(pageSize));
    expect(current()).toEqual([1, 2]);
    page.set(2);
    expect(current()).toEqual([5]);
  });

  it('works with from()', () => {
    expect(from(src).skip(4)()).toEqual([5]);
  });

  it('does not notify downstream when the remaining part is unchanged', () => {
    const items = signal([1, 2, 3]);
    const tracked = trackRuns(skip<number>(1)(items));
    tracked.read();
    items.set([99, 2, 3]);
    tracked.read();
    expect(tracked.runs).toBe(1);
  });
});
