import { signal } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { trackRuns } from '../../testing';
import { groupJoin } from './group-join';

interface Customer {
  id: number;
  name: string;
}
interface Order {
  id: number;
  customerId: number;
}

describe('groupJoin', () => {
  const customers = signal<Customer[]>([
    { id: 1, name: 'Ann' },
    { id: 2, name: 'Bob' },
    { id: 3, name: 'Cid' }, // no orders
  ]);
  const orders = signal<Order[]>([
    { id: 10, customerId: 2 },
    { id: 11, customerId: 1 },
    { id: 12, customerId: 9 }, // no customer -> not in any group
    { id: 13, customerId: 2 },
  ]);
  const orderIds = () =>
    groupJoin<Customer, Order, number, string>(
      orders,
      (c) => c.id,
      (o) => o.customerId,
      (c, os) => `${c.name}:${os.map((o) => o.id).join(',')}`,
    );

  it('returns one result per outer element, in outer order, inner order kept', () => {
    expect(orderIds()(customers)()).toEqual(['Ann:11', 'Bob:10,13', 'Cid:']);
  });

  it('passes [] to outer elements without matches', () => {
    const seen: (readonly Order[])[] = [];
    groupJoin<Customer, Order, number, number>(
      orders,
      (c) => c.id,
      (o) => o.customerId,
      (_, os) => seen.push(os),
    )(customers)();
    expect(seen[2]).toEqual([]);
  });

  it('returns [] for an empty outer sequence', () => {
    expect(orderIds()(signal<Customer[]>([]))()).toEqual([]);
  });

  it('matches NaN keys', () => {
    const outer = signal([{ k: NaN }]);
    const inner = signal([{ k: NaN, v: 1 }]);
    const result = groupJoin<{ k: number }, { k: number; v: number }, number, number>(
      inner,
      (o) => o.k,
      (i) => i.k,
      (_, is) => is.length,
    )(outer);
    expect(result()).toEqual([1]);
  });

  it('gives outer elements with a null or undefined key an empty group, like .NET', () => {
    interface Row {
      k: number | null | undefined;
    }
    const result = groupJoin<Row, Row, unknown, number>(
      signal<Row[]>([{ k: null }, { k: undefined }]),
      (o) => o.k,
      (i) => i.k,
      (_, is) => is.length,
    )(signal<Row[]>([{ k: null }, { k: undefined }]));
    expect(result()).toEqual([0, 0]);
  });

  it('calls each key selector once per element', () => {
    const outerKey = vi.fn((c: Customer) => c.id);
    const innerKey = vi.fn((o: Order) => o.customerId);
    groupJoin(orders, outerKey, innerKey, (c) => c.id)(customers)();
    expect(outerKey).toHaveBeenCalledTimes(3);
    expect(innerKey).toHaveBeenCalledTimes(4);
  });

  it('reacts to both sources', () => {
    const outer = signal<Customer[]>([{ id: 1, name: 'Ann' }]);
    const inner = signal<Order[]>([]);
    const result = groupJoin<Customer, Order, number, number>(
      inner,
      (c) => c.id,
      (o) => o.customerId,
      (_, os) => os.length,
    )(outer);
    expect(result()).toEqual([0]);
    inner.set([
      { id: 1, customerId: 1 },
      { id: 2, customerId: 1 },
    ]);
    expect(result()).toEqual([2]);
    outer.set([
      { id: 1, name: 'Ann' },
      { id: 2, name: 'Bob' },
    ]);
    expect(result()).toEqual([2, 0]);
  });

  it('does not notify downstream when primitive results are unchanged', () => {
    const inner = signal<Order[]>([{ id: 1, customerId: 1 }]);
    const tracked = trackRuns(
      groupJoin<Customer, Order, number, number>(
        inner,
        (c) => c.id,
        (o) => o.customerId,
        (_, os) => os.length,
      )(customers),
    );
    tracked.read();
    inner.set([{ id: 2, customerId: 1 }]); // different order, same counts
    tracked.read();
    expect(tracked.runs).toBe(1);
  });

  it('works with pipe() and from()', () => {
    expect(
      pipe(
        customers,
        groupJoin(
          orders,
          (c) => c.id,
          (o) => o.customerId,
          (c, os) => [c.name, os.length] as const,
        ),
      )(),
    ).toEqual([
      ['Ann', 1],
      ['Bob', 2],
      ['Cid', 0],
    ]);
    expect(
      from(customers)
        .groupJoin(
          orders,
          (c) => c.id,
          (o) => o.customerId,
          (customer, customerOrders) => ({ customer, total: customerOrders.length }),
        )
        .where((x) => x.total > 0)
        .select((x) => x.customer.name)(),
    ).toEqual(['Ann', 'Bob']);
  });
});
