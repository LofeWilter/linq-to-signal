import { signal } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { trackRuns } from '../../testing';
import { countBy } from './count-by';

interface Task {
  readonly id: number;
  readonly status: 'open' | 'done';
}

describe('countBy', () => {
  it('counts per key in order of first occurrence', () => {
    const tasks = signal<Task[]>([
      { id: 1, status: 'done' },
      { id: 2, status: 'open' },
      { id: 3, status: 'done' },
    ]);
    expect(countBy<Task, string>((t) => t.status)(tasks)()).toEqual([
      { key: 'done', value: 2 },
      { key: 'open', value: 1 },
    ]);
  });

  it('handles non-string keys, including NaN', () => {
    expect(countBy<number, boolean>((x) => x > 1)(signal([1, 2, 3]))()).toEqual([
      { key: false, value: 1 },
      { key: true, value: 2 },
    ]);
    expect(countBy<number, number>((x) => x)(signal([NaN, 0, NaN, -0]))()).toEqual([
      { key: NaN, value: 2 },
      { key: 0, value: 2 },
    ]);
  });

  it('returns [] for an empty sequence', () => {
    expect(countBy<number, number>((x) => x)(signal<number[]>([]))()).toEqual([]);
  });

  it('calls key once per element', () => {
    const key = vi.fn((x: number) => x % 2);
    countBy(key)(signal([1, 2, 3, 4]))();
    expect(key).toHaveBeenCalledTimes(4);
  });

  it('reacts to source changes', () => {
    const src = signal(['a']);
    const result = countBy<string, string>((x) => x)(src);
    expect(result()).toEqual([{ key: 'a', value: 1 }]);
    src.set(['a', 'a']);
    expect(result()).toEqual([{ key: 'a', value: 2 }]);
  });

  it('does not notify downstream when the counts are unchanged', () => {
    const src = signal(['a', 'b', 'a']);
    const tracked = trackRuns(countBy<string, string>((x) => x)(src));
    tracked.read();
    src.set(['a', 'a', 'b']); // different order, same first occurrences and counts
    tracked.read();
    expect(tracked.runs).toBe(1);
  });

  it('notifies downstream when a count changes', () => {
    const src = signal(['a', 'b']);
    const tracked = trackRuns(countBy<string, string>((x) => x)(src));
    tracked.read();
    src.set(['a', 'b', 'b']);
    tracked.read();
    expect(tracked.runs).toBe(2);
  });

  it('works with pipe() and from()', () => {
    const tags = signal(['ts', 'ng', 'ts', 'rx', 'ts', 'ng', 'js']);
    expect(
      pipe(
        tags,
        countBy((t) => t),
      )(),
    ).toHaveLength(4);
    expect(
      from(tags)
        .countBy((t) => t)
        .orderByDescending((x) => x.value)
        .take(3)
        .select((x) => x.key)(),
    ).toEqual(['ts', 'ng', 'rx']);
  });
});
