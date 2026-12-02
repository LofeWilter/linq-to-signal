import { signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { trackRuns } from '../../testing';
import { selectMany } from './select-many';

interface Order {
  id: number;
  lines: string[];
}

describe('selectMany', () => {
  const orders = signal<Order[]>([
    { id: 1, lines: ['a', 'b'] },
    { id: 2, lines: [] },
    { id: 3, lines: ['c'] },
  ]);

  it('projects and flattens one level', () => {
    expect(selectMany<Order, string>((o) => o.lines)(orders)()).toEqual(['a', 'b', 'c']);
  });

  it('flattens only one level', () => {
    const nested = signal([[[1]], [[2, 3]]]);
    expect(selectMany<number[][], number[]>((x) => x)(nested)()).toEqual([[1], [2, 3]]);
  });

  it('passes the index', () => {
    expect(selectMany<string, string>((x, i) => [x, String(i)])(signal(['a', 'b']))()).toEqual([
      'a',
      '0',
      'b',
      '1',
    ]);
  });

  it('works with pipe() and from()', () => {
    expect(
      pipe(
        orders,
        selectMany((o) => o.lines),
      )(),
    ).toHaveLength(3);
    expect(from(orders).selectMany((o) => o.lines)()).toEqual(['a', 'b', 'c']);
  });

  it('does not notify downstream when the flattened result is unchanged', () => {
    const src = signal([[1], [2]]);
    const tracked = trackRuns(selectMany<number[], number>((x) => x)(src));
    tracked.read();
    src.set([[1, 2]]);
    tracked.read();
    expect(tracked.runs).toBe(1);
  });

  it('flattens any iterable (Set)', () => {
    const src = signal([{ tags: new Set(['a', 'b']) }, { tags: new Set(['c']) }]);
    expect(selectMany<{ tags: Set<string> }, string>((x) => x.tags)(src)()).toEqual([
      'a',
      'b',
      'c',
    ]);
  });
});
