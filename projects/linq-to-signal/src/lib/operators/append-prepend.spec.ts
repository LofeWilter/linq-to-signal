import { signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { trackRuns } from '../../testing';
import { append, prepend } from './append-prepend';

describe('append / prepend', () => {
  const src = signal([1, 2]);

  it('appends / prepends one value', () => {
    expect(append(3)(src)()).toEqual([1, 2, 3]);
    expect(prepend(0)(src)()).toEqual([0, 1, 2]);
  });

  it('applies chained calls in order, like LINQ', () => {
    expect(pipe(src, append(3), append(4))()).toEqual([1, 2, 3, 4]);
    expect(pipe(src, prepend(0), prepend(-1))()).toEqual([-1, 0, 1, 2]);
  });

  it('adds an array value as one element', () => {
    const rows = signal([[1], [2]]);
    expect(append([3, 4])(rows)()).toEqual([[1], [2], [3, 4]]);
  });

  it('keeps duplicates', () => {
    expect(append(2)(src)()).toEqual([1, 2, 2]);
    expect(prepend(1)(src)()).toEqual([1, 1, 2]);
  });

  it('works on an empty sequence', () => {
    expect(append(1)(signal<number[]>([]))()).toEqual([1]);
    expect(prepend(1)(signal<number[]>([]))()).toEqual([1]);
  });

  it('does not mutate the source array', () => {
    const items = Object.freeze([1, 2]);
    expect(append(3)(signal(items))()).toEqual([1, 2, 3]);
    expect(prepend(0)(signal(items))()).toEqual([0, 1, 2]);
    expect(items).toEqual([1, 2]);
  });

  it('reacts to source changes', () => {
    const items = signal([1]);
    const result = append(9)(items);
    expect(result()).toEqual([1, 9]);
    items.set([1, 2]);
    expect(result()).toEqual([1, 2, 9]);
  });

  it('does not notify downstream when the result is unchanged', () => {
    const items = signal([1, 2]);
    const tracked = trackRuns(append(3)(items));
    tracked.read();
    items.set([1, 2]); // new array, same content
    tracked.read();
    expect(tracked.runs).toBe(1);
  });

  it('works with pipe() and from()', () => {
    expect(pipe(src, append(3), prepend(0))()).toEqual([0, 1, 2, 3]);
    expect(
      from(signal([{ name: 'France' }, { name: 'Spain' }]))
        .select((c) => c.name)
        .prepend('Any')(),
    ).toEqual(['Any', 'France', 'Spain']);
    expect(from(src).append(3)()).toEqual([1, 2, 3]);
  });
});
