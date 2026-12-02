import { signal } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { trackRuns } from '../../testing';
import { select } from './select';

describe('select', () => {
  it('projects every element', () => {
    expect(select<number, string>((x) => `#${x}`)(signal([1, 2]))()).toEqual(['#1', '#2']);
  });

  it('passes the index to the selector', () => {
    expect(select<string, number>((_, i) => i)(signal(['a', 'b']))()).toEqual([0, 1]);
  });

  it('is lazy: does not run until read', () => {
    const selector = vi.fn((x: number) => x * 2);
    const doubled = select(selector)(signal([1, 2, 3]));
    expect(selector).not.toHaveBeenCalled();
    expect(doubled()).toEqual([2, 4, 6]);
    expect(selector).toHaveBeenCalledTimes(3);
  });

  it('caches: reading twice without changes does not re-run the selector', () => {
    const selector = vi.fn((x: number) => x * 2);
    const doubled = select(selector)(signal([1, 2, 3]));
    doubled();
    doubled();
    expect(selector).toHaveBeenCalledTimes(3);
  });

  it('does not notify downstream when projected values are unchanged', () => {
    const src = signal([{ id: 1, name: 'a' }]);
    const tracked = trackRuns(select<{ id: number; name: string }, number>((u) => u.id)(src));
    tracked.read();
    src.set([{ id: 1, name: 'renamed' }]);
    tracked.read();
    expect(tracked.runs).toBe(1);
  });

  it('works with pipe() and from()', () => {
    const src = signal([1, 2]);
    expect(
      pipe(
        src,
        select((x) => x + 1),
      )(),
    ).toEqual([2, 3]);
    expect(from(src).select((x) => x + 1)()).toEqual([2, 3]);
  });
});
