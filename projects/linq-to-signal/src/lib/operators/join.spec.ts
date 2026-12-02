import { signal } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { join } from './join';

interface Customer {
  id: number;
  name: string;
}
interface Order {
  id: number;
  customerId: number;
}

describe('join', () => {
  const customers = signal<Customer[]>([
    { id: 1, name: 'Ann' },
    { id: 2, name: 'Bob' },
  ]);
  const orders = signal<Order[]>([
    { id: 10, customerId: 2 },
    { id: 11, customerId: 1 },
    { id: 12, customerId: 9 }, // no customer -> dropped (inner join)
    { id: 13, customerId: 2 },
  ]);
  const byCustomer = () =>
    join<Order, Customer, number, string>(
      customers,
      (o) => o.customerId,
      (c) => c.id,
      (o, c) => `${o.id}:${c.name}`,
    );

  it('inner-joins on equal keys, keeping outer order', () => {
    expect(byCustomer()(orders)()).toEqual(['10:Bob', '11:Ann', '13:Bob']);
  });

  it('emits one result per matching inner element', () => {
    const tags = signal([
      { customerId: 1, tag: 'vip' },
      { customerId: 1, tag: 'new' },
    ]);
    const result = join<Customer, { customerId: number; tag: string }, number, string>(
      tags,
      (c) => c.id,
      (t) => t.customerId,
      (c, t) => `${c.name}:${t.tag}`,
    )(customers);
    expect(result()).toEqual(['Ann:vip', 'Ann:new']);
  });

  it('calls each key selector once per element (uses a lookup, not nested scans)', () => {
    const innerKey = vi.fn((c: Customer) => c.id);
    join<Order, Customer, number, number>(
      customers,
      (o) => o.customerId,
      innerKey,
      (o) => o.id,
    )(orders)();
    expect(innerKey).toHaveBeenCalledTimes(customers().length);
  });

  it('reacts to both sources', () => {
    const cs = signal(customers());
    const os = signal(orders());
    const result = join<Order, Customer, number, string>(
      cs,
      (o) => o.customerId,
      (c) => c.id,
      (o, c) => `${o.id}:${c.name}`,
    )(os);
    expect(result()).toEqual(['10:Bob', '11:Ann', '13:Bob']);
    cs.update((list) => [...list, { id: 9, name: 'Cid' }]);
    expect(result()).toEqual(['10:Bob', '11:Ann', '12:Cid', '13:Bob']);
    os.set([]);
    expect(result()).toEqual([]);
  });

  it('works with pipe() and from()', () => {
    const q = from(orders).join(
      customers,
      (o) => o.customerId,
      (c) => c.id,
      (_, c) => c.name,
    );
    expect(q()).toEqual(['Bob', 'Ann', 'Bob']);
    expect(pipe(orders, byCustomer())()).toHaveLength(3);
  });

  it('never matches null or undefined keys, like .NET', () => {
    const outer = signal([{ k: null }, { k: undefined }, { k: 1 }]);
    const inner = signal([{ k: null }, { k: undefined }, { k: 1 }]);
    const result = join<
      { k: number | null | undefined },
      { k: number | null | undefined },
      unknown,
      unknown
    >(
      inner,
      (o) => o.k,
      (i) => i.k,
      (o) => o.k,
    )(outer);
    expect(result()).toEqual([1]);
  });

  it('matches keys with SameValueZero (NaN joins NaN)', () => {
    const left = signal([{ k: NaN, v: 'a' }]);
    const right = signal([{ k: NaN, w: 'b' }]);
    const result = join<{ k: number; v: string }, { k: number; w: string }, number, string>(
      right,
      (l) => l.k,
      (r) => r.k,
      (l, r) => l.v + r.w,
    )(left);
    expect(result()).toEqual(['ab']);
  });
});
