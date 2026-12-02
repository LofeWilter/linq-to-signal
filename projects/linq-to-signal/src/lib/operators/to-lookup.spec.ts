import { signal } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { trackRuns } from '../../testing';
import { toLookup } from './to-lookup';

interface Task {
  readonly id: number;
  readonly status: string;
}

const t1: Task = { id: 1, status: 'open' };
const t2: Task = { id: 2, status: 'done' };
const t3: Task = { id: 3, status: 'open' };

const byStatus = () => toLookup<Task, string>((t) => t.status);

describe('toLookup', () => {
  it('groups by key', () => {
    const lookup = byStatus()(signal([t1, t2, t3]))();
    expect(lookup.get('open')).toEqual([t1, t3]);
    expect(lookup.get('done')).toEqual([t2]);
  });

  it('returns [] from .get() for a missing key, like .NET', () => {
    const lookup = byStatus()(signal([t1]))();
    expect(lookup.get('blocked')).toEqual([]);
    expect(Object.isFrozen(lookup.get('blocked'))).toBe(true);
    expect(lookup.has('blocked')).toBe(false);
    expect(lookup.has('open')).toBe(true);
  });

  it('orders keys by first occurrence and keeps source order within a group', () => {
    const lookup = byStatus()(signal([t2, t3, t1]))();
    expect([...lookup.keys()]).toEqual(['done', 'open']);
    expect(lookup.get('open')).toEqual([t3, t1]);
  });

  it('returns an empty map for an empty sequence', () => {
    expect(byStatus()(signal<Task[]>([]))().size).toBe(0);
  });

  it('matches NaN keys', () => {
    expect(toLookup<number, number>((x) => x)(signal([NaN, NaN]))().get(NaN)).toHaveLength(2);
  });

  it('calls key once per element', () => {
    const key = vi.fn((t: Task) => t.status);
    toLookup(key)(signal([t1, t2, t3]))();
    expect(key).toHaveBeenCalledTimes(3);
  });

  it('reacts to source changes', () => {
    const src = signal([t1]);
    const lookup = byStatus()(src);
    expect(lookup().get('done')).toEqual([]);
    src.set([t1, t2]);
    expect(lookup().get('done')).toEqual([t2]);
  });

  it('does not notify downstream when the grouping is unchanged', () => {
    const src = signal([t1, t2, t3]);
    const tracked = trackRuns(byStatus()(src));
    tracked.read();
    src.set([t1, t2, t3]); // new array, same items
    tracked.read();
    src.set([t1, t3, t2]); // different source order, same groups and key order
    tracked.read();
    expect(tracked.runs).toBe(1);
  });

  it('notifies downstream when a group or the key order changes', () => {
    const src = signal([t1, t2]);
    const tracked = trackRuns(byStatus()(src));
    tracked.read();
    src.set([t2, t1]); // key order changed
    tracked.read();
    src.set([t2, t1, t3]); // a group changed
    tracked.read();
    expect(tracked.runs).toBe(3);
  });

  it('works with pipe() and from()', () => {
    const src = signal([t1, t2, t3]);
    expect(
      pipe(
        src,
        toLookup((t) => t.status),
      )().get('open'),
    ).toEqual([t1, t3]);
    expect(
      from(src)
        .toLookup((t) => t.status)()
        .get('done'),
    ).toEqual([t2]);
  });
});
