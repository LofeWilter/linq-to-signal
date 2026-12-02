import { computed, signal } from '@angular/core';
import type { Signal, WritableSignal } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import * as op from '../operators';
import { asc, desc } from './comparer';
import { from } from './from';
import { pipe } from './pipe';
import type { Source } from './types';

/**
 * Reactivity contract, checked for every operator:
 * - the result is cached: reading it again without a change does not re-run the operator
 * - one source change re-runs it exactly once, however often the result is read
 * - building the operator reads no signal, so it never subscribes the caller's context
 * - a second source is tracked too
 *
 * "Ran" is detected with a Proxy around the source array that counts every access: an
 * operator that re-runs has to touch its input, a cached read does not.
 */

interface Row {
  readonly id: number;
  readonly g: number;
  readonly v: number;
}

const rows = (n: number, offset = 0): Row[] =>
  Array.from({ length: n }, (_, i) => ({ id: i + offset, g: (i + offset) % 3, v: (i * 7) % 5 }));

interface Counted {
  readonly signal: WritableSignal<readonly Row[]>;
  /** Replaces the array with a new (counted) one. */
  set(items: readonly Row[]): void;
  /** Accesses since the last `reset()`. */
  readonly touches: number;
  reset(): void;
}

function counted(items: readonly Row[]): Counted {
  let touches = 0;
  const wrap = (xs: readonly Row[]) =>
    new Proxy(xs, {
      get(target, key, receiver) {
        touches++;
        return Reflect.get(target, key, receiver) as unknown;
      },
    });
  const s = signal<readonly Row[]>(wrap(items));
  return {
    signal: s,
    set: (xs) => s.set(wrap(xs)),
    get touches() {
      return touches;
    },
    reset: () => (touches = 0),
  };
}

type Build = (src: Source<Row>, other: Source<Row>) => Signal<unknown>;

const byId = (r: Row) => r.id;

const CASES: Record<string, Build> = {
  where: (s) =>
    pipe(
      s,
      op.where((r) => r.v > 1),
    ),
  'where (type guard)': (s) =>
    pipe(
      s,
      op.where((r): r is Row => r.v > 1),
    ),
  select: (s) =>
    pipe(
      s,
      op.select((r) => r.v),
    ),
  selectMany: (s) =>
    pipe(
      s,
      op.selectMany((r) => [r.v, r.g]),
    ),
  take: (s) => pipe(s, op.take(2)),
  skip: (s) => pipe(s, op.skip(2)),
  takeLast: (s) => pipe(s, op.takeLast(2)),
  skipLast: (s) => pipe(s, op.skipLast(2)),
  takeWhile: (s) =>
    pipe(
      s,
      op.takeWhile((r) => r.id < 3),
    ),
  skipWhile: (s) =>
    pipe(
      s,
      op.skipWhile((r) => r.id < 3),
    ),
  chunk: (s) => pipe(s, op.chunk(2)),
  firstOrDefault: (s) =>
    pipe(
      s,
      op.firstOrDefault((r) => r.v === 4),
    ),
  lastOrDefault: (s) =>
    pipe(
      s,
      op.lastOrDefault((r) => r.v === 4),
    ),
  elementAtOrDefault: (s) => pipe(s, op.elementAtOrDefault(1)),
  singleOrDefault: (s) =>
    pipe(
      s,
      op.singleOrDefault((r) => r.id === 1),
    ),
  any: (s) =>
    pipe(
      s,
      op.any((r) => r.v === 9),
    ),
  all: (s) =>
    pipe(
      s,
      op.all((r) => r.v < 9),
    ),
  contains: (s) => pipe(s, op.contains({ id: -1, g: 0, v: 0 })),
  sequenceEqual: (s, o) => pipe(s, op.sequenceEqual(o)),
  count: (s) =>
    pipe(
      s,
      op.count((r) => r.v > 1),
    ),
  sum: (s) =>
    pipe(
      s,
      op.sum((r) => r.v),
    ),
  min: (s) =>
    pipe(
      s,
      op.min((r) => r.v),
    ),
  max: (s) =>
    pipe(
      s,
      op.max((r) => r.v),
    ),
  average: (s) =>
    pipe(
      s,
      op.average((r) => r.v),
    ),
  minBy: (s) =>
    pipe(
      s,
      op.minBy((r) => r.v),
    ),
  maxBy: (s) =>
    pipe(
      s,
      op.maxBy((r) => r.v),
    ),
  aggregate: (s) =>
    pipe(
      s,
      op.aggregate(0, (t, r) => t + r.v),
    ),
  distinct: (s) => pipe(s, op.distinct()),
  distinctBy: (s) =>
    pipe(
      s,
      op.distinctBy((r) => r.g),
    ),
  concat: (s, o) => pipe(s, op.concat(o)),
  append: (s) => pipe(s, op.append({ id: -1, g: 0, v: 0 })),
  prepend: (s) => pipe(s, op.prepend({ id: -1, g: 0, v: 0 })),
  union: (s, o) => pipe(s, op.union(o)),
  intersect: (s, o) => pipe(s, op.intersect(o)),
  except: (s, o) => pipe(s, op.except(o)),
  unionBy: (s, o) => pipe(s, op.unionBy(o, byId)),
  intersectBy: (s, o) => pipe(s, op.intersectBy(pipe(o, op.select(byId)), byId)),
  exceptBy: (s, o) => pipe(s, op.exceptBy(pipe(o, op.select(byId)), byId)),
  orderBy: (s) =>
    pipe(
      s,
      op.orderBy((r) => r.v),
    ),
  orderByDescending: (s) =>
    pipe(
      s,
      op.orderByDescending((r) => r.v),
    ),
  'orderBy.thenBy': (s) =>
    from(s)
      .orderBy((r) => r.g)
      .thenBy((r) => r.v),
  'orderBy.thenByDescending': (s) =>
    from(s)
      .orderBy((r) => r.g)
      .thenByDescending((r) => r.v),
  sortBy: (s) =>
    pipe(
      s,
      op.sortBy(
        asc((r: Row) => r.g),
        desc((r: Row) => r.v),
        asc(byId),
      ),
    ),
  reverse: (s) => pipe(s, op.reverse()),
  groupBy: (s) =>
    pipe(
      s,
      op.groupBy((r) => r.g),
    ),
  countBy: (s) =>
    pipe(
      s,
      op.countBy((r) => r.g),
    ),
  aggregateBy: (s) =>
    pipe(
      s,
      op.aggregateBy(
        (r) => r.g,
        () => 0,
        (t, r) => t + r.v,
      ),
    ),
  join: (s, o) =>
    pipe(
      s,
      op.join(o, byId, byId, (a, b) => a.v + b.v),
    ),
  groupJoin: (s, o) =>
    pipe(
      s,
      op.groupJoin(o, byId, byId, (_, bs) => bs.length),
    ),
  leftJoin: (s, o) =>
    pipe(
      s,
      op.leftJoin(o, byId, byId, (a, b) => a.v + (b?.v ?? 0)),
    ),
  rightJoin: (s, o) =>
    pipe(
      s,
      op.rightJoin(o, byId, byId, (a, b) => (a?.v ?? 0) + b.v),
    ),
  'zip (tuple)': (s, o) => pipe(s, op.zip(o)),
  'zip (selector)': (s, o) =>
    pipe(
      s,
      op.zip(o, (a, b) => a.v + b.v),
    ),
  toMap: (s) => pipe(s, op.toMap(byId)),
  toLookup: (s) =>
    pipe(
      s,
      op.toLookup((r) => r.g),
    ),
  toSet: (s) => pipe(s, op.toSet(byId)),
  from: (s) => from(s),
};

const TWO_SOURCES = new Set([
  'sequenceEqual',
  'concat',
  'union',
  'intersect',
  'except',
  'unionBy',
  'intersectBy',
  'exceptBy',
  'join',
  'groupJoin',
  'leftJoin',
  'rightJoin',
  'zip (tuple)',
  'zip (selector)',
]);

describe.each(Object.entries(CASES))('reactivity: %s', (name, build) => {
  it('caches its result: a second read does not re-run it', () => {
    const src = counted(rows(6));
    const out = build(src.signal, signal(rows(6, 3)));
    out();
    src.reset();
    out();
    out();
    expect(src.touches).toBe(0);
  });

  it('re-runs once per source change, however often it is read', () => {
    const src = counted(rows(6));
    const out = build(src.signal, signal(rows(6, 3)));
    out();
    src.set(rows(7));
    src.reset();
    out();
    const afterFirstRead = src.touches;
    out();
    out();
    expect(afterFirstRead).toBeGreaterThan(0);
    expect(src.touches).toBe(afterFirstRead);
  });

  it('reads no signal while it is being built', () => {
    const src = signal<readonly Row[]>(rows(6));
    const other = signal<readonly Row[]>(rows(6, 3));
    const builds = vi.fn();
    const outer = computed(() => {
      builds();
      build(src, other);
      return 0;
    });
    outer();
    src.set(rows(7));
    other.set(rows(7, 3));
    outer();
    expect(builds).toHaveBeenCalledTimes(1);
  });

  it.runIf(TWO_SOURCES.has(name))('tracks the second source', () => {
    const other = counted(rows(6, 3));
    const out = build(signal(rows(6)), other.signal);
    out();
    other.set(rows(7, 3));
    other.reset();
    out();
    expect(other.touches).toBeGreaterThan(0);
    other.reset();
    out();
    expect(other.touches).toBe(0);
  });
});

describe('reactivity: chains', () => {
  it('a parameter signal of a later step does not re-run earlier steps', () => {
    const predicate = vi.fn((r: Row) => r.v > 1);
    const n = signal(2);
    const out = from(signal(rows(10)))
      .where(predicate)
      .orderBy((r) => r.v)
      .take(n);
    out();
    predicate.mockClear();
    n.set(3);
    expect(out()).toHaveLength(3);
    expect(predicate).not.toHaveBeenCalled();
  });

  it('a step whose result is unchanged stops the update before later steps', () => {
    const src = signal(rows(10));
    const key = vi.fn((r: Row) => r.v);
    const out = from(src)
      .where((r) => r.id < 5)
      .orderBy(key);
    out();
    key.mockClear();
    src.set([...rows(5), ...rows(5, 100)]); // the first 5 rows are new objects
    out();
    expect(key).toHaveBeenCalled(); // new objects -> where's result changed -> orderBy re-runs

    const same = src();
    src.set([...same.slice(0, 5), ...rows(5, 200)]); // same first 5 objects, different tail
    key.mockClear();
    out();
    expect(key).not.toHaveBeenCalled(); // where's result is unchanged -> orderBy does not re-run
  });

  it('a signal read inside a lambda is tracked, and only re-runs that step', () => {
    const min = signal(1);
    const select = vi.fn((r: Row) => r.id);
    const out = from(signal(rows(10)))
      .select(select)
      .where((id) => id >= min());
    out();
    select.mockClear();
    min.set(5);
    expect(out()).toEqual([5, 6, 7, 8, 9]);
    expect(select).not.toHaveBeenCalled();
  });

  it('reading a query in an effect-like consumer does not re-run unchanged steps', () => {
    const src = signal(rows(10));
    const predicate = vi.fn((r: Row) => r.v > 1);
    const q = from(src).where(predicate);
    const total = q.sum((r) => r.v);
    const first = q.firstOrDefault();
    total();
    first();
    expect(predicate).toHaveBeenCalledTimes(10); // shared step ran once for both consumers
  });
});
