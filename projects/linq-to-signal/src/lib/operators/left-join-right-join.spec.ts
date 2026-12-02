import { signal } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { leftJoin, rightJoin } from './left-join-right-join';

interface Customer {
  id: number;
  name: string;
}
interface Order {
  id: number;
  customerId: number;
}

const customers = signal<Customer[]>([
  { id: 1, name: 'Ann' },
  { id: 2, name: 'Bob' },
  { id: 3, name: 'Cid' }, // no orders
]);
const orders = signal<Order[]>([
  { id: 10, customerId: 2 },
  { id: 11, customerId: 1 },
  { id: 12, customerId: 9 }, // no customer
  { id: 13, customerId: 2 },
]);

describe('leftJoin', () => {
  const ordersWithCustomer = () =>
    leftJoin<Order, Customer, number, string>(
      customers,
      (o) => o.customerId,
      (c) => c.id,
      (o, c) => `${o.id}:${c?.name ?? '-'}`,
    );

  it('matches like join and keeps unmatched outer elements once, with undefined', () => {
    expect(ordersWithCustomer()(orders)()).toEqual(['10:Bob', '11:Ann', '12:-', '13:Bob']);
  });

  it('passes undefined as inner for unmatched outer elements', () => {
    const selector = vi.fn((o: Order, c: Customer | undefined) => c);
    leftJoin(
      customers,
      (o: Order) => o.customerId,
      (c) => c.id,
      selector,
    )(signal([{ id: 12, customerId: 9 }]))();
    expect(selector).toHaveBeenCalledExactlyOnceWith({ id: 12, customerId: 9 }, undefined);
  });

  it('produces one result per matching inner element, in inner order', () => {
    expect(
      leftJoin<Customer, Order, number, string>(
        orders,
        (c) => c.id,
        (o) => o.customerId,
        (c, o) => `${c.name}:${o?.id ?? '-'}`,
      )(customers)(),
    ).toEqual(['Ann:11', 'Bob:10', 'Bob:13', 'Cid:-']);
  });

  it('returns [] for an empty outer sequence', () => {
    expect(ordersWithCustomer()(signal<Order[]>([]))()).toEqual([]);
  });

  it('matches NaN keys', () => {
    const result = leftJoin<{ k: number }, { k: number; v: string }, number, string | undefined>(
      signal([{ k: NaN, v: 'x' }]),
      (o) => o.k,
      (i) => i.k,
      (_, i) => i?.v,
    )(signal([{ k: NaN }]));
    expect(result()).toEqual(['x']);
  });

  it('calls each key selector once per element', () => {
    const outerKey = vi.fn((o: Order) => o.customerId);
    const innerKey = vi.fn((c: Customer) => c.id);
    leftJoin(customers, outerKey, innerKey, (o) => o.id)(orders)();
    expect(outerKey).toHaveBeenCalledTimes(4);
    expect(innerKey).toHaveBeenCalledTimes(3);
  });

  it('reacts to both sources', () => {
    const outer = signal<Order[]>([{ id: 1, customerId: 1 }]);
    const inner = signal<Customer[]>([]);
    const result = leftJoin<Order, Customer, number, string>(
      inner,
      (o) => o.customerId,
      (c) => c.id,
      (o, c) => `${o.id}:${c?.name ?? '-'}`,
    )(outer);
    expect(result()).toEqual(['1:-']);
    inner.set([{ id: 1, name: 'Ann' }]);
    expect(result()).toEqual(['1:Ann']);
    outer.set([{ id: 2, customerId: 1 }]);
    expect(result()).toEqual(['2:Ann']);
  });
});

describe('rightJoin', () => {
  const customersWithOrders = () =>
    rightJoin<Order, Customer, number, string>(
      customers,
      (o) => o.customerId,
      (c) => c.id,
      (o, c) => `${c.name}:${o?.id ?? '-'}`,
    );

  it('keeps every inner element (inner order, then outer order) and drops unmatched outers', () => {
    expect(customersWithOrders()(orders)()).toEqual(['Ann:11', 'Bob:10', 'Bob:13', 'Cid:-']);
  });

  it('passes undefined as outer for unmatched inner elements', () => {
    const selector = vi.fn((o: Order | undefined, _c: Customer) => o);
    rightJoin(
      signal([{ id: 3, name: 'Cid' }]),
      (o: Order) => o.customerId,
      (c) => c.id,
      selector,
    )(orders)();
    expect(selector).toHaveBeenCalledExactlyOnceWith(undefined, { id: 3, name: 'Cid' });
  });

  it('returns every inner with undefined for an empty outer sequence', () => {
    expect(customersWithOrders()(signal<Order[]>([]))()).toEqual(['Ann:-', 'Bob:-', 'Cid:-']);
  });

  it('matches NaN keys', () => {
    const result = rightJoin<{ k: number; v: string }, { k: number }, number, string | undefined>(
      signal([{ k: NaN }]),
      (o) => o.k,
      (i) => i.k,
      (o) => o?.v,
    )(signal([{ k: NaN, v: 'x' }]));
    expect(result()).toEqual(['x']);
  });

  it('calls each key selector once per element', () => {
    const outerKey = vi.fn((o: Order) => o.customerId);
    const innerKey = vi.fn((c: Customer) => c.id);
    rightJoin(customers, outerKey, innerKey, (_, c) => c.id)(orders)();
    expect(outerKey).toHaveBeenCalledTimes(4);
    expect(innerKey).toHaveBeenCalledTimes(3);
  });

  it('reacts to both sources', () => {
    const outer = signal<Order[]>([]);
    const inner = signal<Customer[]>([{ id: 1, name: 'Ann' }]);
    const result = rightJoin<Order, Customer, number, string>(
      inner,
      (o) => o.customerId,
      (c) => c.id,
      (o, c) => `${c.name}:${o?.id ?? '-'}`,
    )(outer);
    expect(result()).toEqual(['Ann:-']);
    outer.set([{ id: 7, customerId: 1 }]);
    expect(result()).toEqual(['Ann:7']);
    inner.set([{ id: 2, name: 'Bob' }]);
    expect(result()).toEqual(['Bob:-']);
  });
});

describe('leftJoin / rightJoin: null keys', () => {
  interface Row {
    id: string;
    k: number | null | undefined;
  }
  const rows = signal<Row[]>([
    { id: 'n', k: null },
    { id: 'u', k: undefined },
  ]);

  it('never matches null or undefined keys, like .NET', () => {
    expect(
      leftJoin<Row, Row, unknown, string>(
        rows,
        (o) => o.k,
        (i) => i.k,
        (o, i) => `${o.id}:${i?.id ?? '-'}`,
      )(rows)(),
    ).toEqual(['n:-', 'u:-']);
    expect(
      rightJoin<Row, Row, unknown, string>(
        rows,
        (o) => o.k,
        (i) => i.k,
        (o, i) => `${o?.id ?? '-'}:${i.id}`,
      )(rows)(),
    ).toEqual(['-:n', '-:u']);
  });
});

describe('leftJoin / rightJoin: pipe() and from()', () => {
  it('works with pipe() and from()', () => {
    expect(
      pipe(
        orders,
        leftJoin(
          customers,
          (o) => o.customerId,
          (c) => c.id,
          (o, c) => c?.name ?? '(deleted)',
        ),
      )(),
    ).toEqual(['Bob', 'Ann', '(deleted)', 'Bob']);
    expect(
      from(orders).leftJoin(
        customers,
        (o) => o.customerId,
        (c) => c.id,
        (order, customer) => ({ id: order.id, customer: customer?.name ?? '(deleted)' }),
      )(),
    ).toEqual([
      { id: 10, customer: 'Bob' },
      { id: 11, customer: 'Ann' },
      { id: 12, customer: '(deleted)' },
      { id: 13, customer: 'Bob' },
    ]);
    expect(
      from(orders)
        .rightJoin(
          customers,
          (o) => o.customerId,
          (c) => c.id,
          (o, c) => (o ? null : c.name),
        )
        .where((name): name is string => name !== null)(),
    ).toEqual(['Cid']);
  });
});
