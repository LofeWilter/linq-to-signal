import { signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { trackRuns } from '../../testing';
import { groupBy } from './group-by';

interface Pet {
  kind: string;
  name: string;
}

describe('groupBy', () => {
  const pets = signal<Pet[]>([
    { kind: 'dog', name: 'Rex' },
    { kind: 'cat', name: 'Tom' },
    { kind: 'dog', name: 'Max' },
  ]);

  it('groups by key in order of first occurrence', () => {
    const groups = groupBy<Pet, string>((p) => p.kind)(pets)();
    expect(groups.map((g) => g.key)).toEqual(['dog', 'cat']);
    expect(groups[0]!.items.map((p) => p.name)).toEqual(['Rex', 'Max']);
    expect(groups[1]!.items.map((p) => p.name)).toEqual(['Tom']);
  });

  it('returns no groups for an empty sequence', () => {
    expect(groupBy<Pet, string>((p) => p.kind)(signal<Pet[]>([]))()).toEqual([]);
  });

  it('supports non-string keys', () => {
    const groups = groupBy<number, boolean>((x) => x % 2 === 0)(signal([1, 2, 3]))();
    expect(groups).toEqual([
      { key: false, items: [1, 3] },
      { key: true, items: [2] },
    ]);
  });

  it('does not notify downstream when the grouping is structurally unchanged', () => {
    const a = { kind: 'dog', name: 'Rex' };
    const b = { kind: 'cat', name: 'Tom' };
    const src = signal([a, b]);
    const tracked = trackRuns(groupBy<Pet, string>((p) => p.kind)(src));
    tracked.read();
    src.set([a, b]); // new array, same items -> same groups
    tracked.read();
    expect(tracked.runs).toBe(1);
  });

  it('works with pipe() and from()', () => {
    expect(
      pipe(
        pets,
        groupBy((p) => p.kind),
      )(),
    ).toHaveLength(2);
    expect(
      from(pets)
        .groupBy((p) => p.kind)
        .select((g) => `${g.key}:${g.items.length}`)(),
    ).toEqual(['dog:2', 'cat:1']);
  });

  it('makes each group iterable, like IGrouping', () => {
    const [odd] = groupBy<number, boolean>((x) => x % 2 === 1)(signal([1, 2, 3]))();
    expect(odd?.key).toBe(true);
    expect([...(odd ?? [])]).toEqual([1, 3]);
  });
});
