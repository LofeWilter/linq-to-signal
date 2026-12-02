import { signal } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { shallowArrayEqual } from '../core/equality';
import { trackRuns } from '../../testing';
import { aggregateBy } from './aggregate-by';

interface Order {
  readonly customerId: number;
  readonly amount: number;
}

const totals = () =>
  aggregateBy<Order, number, number>(
    (o) => o.customerId,
    () => 0,
    (sum, o) => sum + o.amount,
  );

describe('aggregateBy', () => {
  const orders = signal<Order[]>([
    { customerId: 2, amount: 10 },
    { customerId: 1, amount: 5 },
    { customerId: 2, amount: 7 },
  ]);

  it('aggregates per key in order of first occurrence', () => {
    expect(totals()(orders)()).toEqual([
      { key: 2, value: 17 },
      { key: 1, value: 5 },
    ]);
  });

  it('returns [] for an empty sequence', () => {
    expect(totals()(signal<Order[]>([]))()).toEqual([]);
  });

  it('calls seedSelector once per key, with the key', () => {
    const seed = vi.fn((k: number) => k * 100);
    const result = aggregateBy<Order, number, number>(
      (o) => o.customerId,
      seed,
      (sum, o) => sum + o.amount,
    )(orders);
    expect(result()).toEqual([
      { key: 2, value: 217 },
      { key: 1, value: 105 },
    ]);
    expect(seed).toHaveBeenCalledTimes(2);
    expect(seed.mock.calls).toEqual([[2], [1]]);
  });

  it('allows a seed or accumulated value that is undefined', () => {
    const result = aggregateBy<number, string, number | undefined>(
      () => 'k',
      () => undefined,
      (acc, x) => (acc === undefined ? x : acc + x),
    )(signal([1, 2]));
    expect(result()).toEqual([{ key: 'k', value: 3 }]);
  });

  it('calls key once per element', () => {
    const key = vi.fn((o: Order) => o.customerId);
    aggregateBy(
      key,
      () => 0,
      (sum: number, o: Order) => sum + o.amount,
    )(orders)();
    expect(key).toHaveBeenCalledTimes(3);
  });

  it('starts every recomputation from fresh seeds', () => {
    const src = signal([1, 2, 3]);
    const mutating = aggregateBy<number, string, number[]>(
      (x) => (x % 2 ? 'odd' : 'even'),
      () => [],
      (acc, x) => {
        acc.push(x); // bad practice, but must not leak across runs
        return acc;
      },
    )(src);
    expect(mutating()).toEqual([
      { key: 'odd', value: [1, 3] },
      { key: 'even', value: [2] },
    ]);
    src.set([1, 2, 3, 5]);
    expect(mutating()).toEqual([
      { key: 'odd', value: [1, 3, 5] },
      { key: 'even', value: [2] },
    ]);
  });

  it('does not notify downstream when primitive values are unchanged', () => {
    const src = signal<Order[]>([{ customerId: 1, amount: 5 }]);
    const tracked = trackRuns(totals()(src));
    tracked.read();
    src.set([
      { customerId: 1, amount: 2 },
      { customerId: 1, amount: 3 },
    ]); // same total
    tracked.read();
    expect(tracked.runs).toBe(1);
  });

  it('uses options.equal for object values', () => {
    const src = signal([1, 2]);
    const make = (equal?: (a: readonly number[], b: readonly number[]) => boolean) =>
      trackRuns(
        aggregateBy<number, string, readonly number[]>(
          () => 'all',
          () => [],
          (acc, x) => [...acc, x],
          { equal },
        )(src),
      );
    const withEqual = make((a, b) => shallowArrayEqual(a, b));
    const withoutEqual = make();
    withEqual.read();
    withoutEqual.read();
    src.set([1, 2]);
    withEqual.read();
    withoutEqual.read();
    expect(withEqual.runs).toBe(1);
    expect(withoutEqual.runs).toBe(2);
  });

  it('reacts to source changes', () => {
    const src = signal<Order[]>([{ customerId: 1, amount: 5 }]);
    const result = totals()(src);
    expect(result()).toEqual([{ key: 1, value: 5 }]);
    src.set([{ customerId: 3, amount: 1 }]);
    expect(result()).toEqual([{ key: 3, value: 1 }]);
  });

  it('works with pipe() and from()', () => {
    expect(
      pipe(
        orders,
        aggregateBy(
          (o) => o.customerId,
          () => 0,
          (sum, o) => sum + o.amount,
        ),
      )(),
    ).toEqual([
      { key: 2, value: 17 },
      { key: 1, value: 5 },
    ]);
    expect(
      from(orders)
        .aggregateBy(
          (o) => o.customerId,
          () => 0,
          (sum, o) => sum + o.amount,
        )
        .orderBy((x) => x.value)
        .select((x) => x.key)(),
    ).toEqual([1, 2]);
  });
});
