import { signal } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { trackRuns } from '../../testing';
import { toRecord } from './to-record';

interface Product {
  readonly sku: string;
  readonly price: number;
}

const apple: Product = { sku: 'apple', price: 3 };
const pear: Product = { sku: 'pear', price: 12 };

describe('toRecord', () => {
  it('builds a plain object from key to element', () => {
    const record = toRecord<Product, string>((p) => p.sku)(signal([apple, pear]))();
    expect(record).toEqual({ apple, pear });
    expect(Object.getPrototypeOf(record)).toBe(Object.prototype);
    expect(JSON.parse(JSON.stringify(record))).toEqual({ apple, pear });
  });

  it('maps to value(item, index) when given a value selector', () => {
    const record = toRecord<Product, string, string>(
      (p) => p.sku,
      (p, i) => `${i}:${p.price}`,
    )(signal([apple, pear]))();
    expect(record).toEqual({ apple: '0:3', pear: '1:12' });
  });

  it('stores number keys as strings, in object key order', () => {
    const record = toRecord<number, number>((n) => n)(signal([20, 3]))();
    expect(Object.keys(record)).toEqual(['3', '20']);
  });

  it('throws on a duplicate key, also between 1 and "1"', () => {
    const dup = toRecord<Product, string>((p) => p.sku)(signal([apple, { ...apple }]));
    expect(() => dup()).toThrow('toRecord: duplicate key apple');
    const mixed = toRecord<string | number, string | number>((x) => x)(signal([1, '1']));
    expect(() => mixed()).toThrow('toRecord: duplicate key 1');
  });

  it('throws a TypeError for keys that are not strings or numbers', () => {
    const bad = toRecord((x: { k: unknown }) => x.k as string)(signal([{ k: null }]));
    expect(() => bad()).toThrow(TypeError);
  });

  it('stores a "__proto__" key as a normal key', () => {
    const record = toRecord<string, string>((s) => s)(signal(['__proto__']))();
    expect(Object.keys(record)).toEqual(['__proto__']);
    expect(Object.getPrototypeOf(record)).toBe(Object.prototype);
  });

  it('returns {} for an empty sequence', () => {
    expect(toRecord<Product, string>((p) => p.sku)(signal<Product[]>([]))()).toEqual({});
  });

  it('calls key once per element', () => {
    const key = vi.fn((p: Product) => p.sku);
    toRecord(key)(signal([apple, pear]))();
    expect(key).toHaveBeenCalledTimes(2);
  });

  it('does not notify downstream when the entries are unchanged', () => {
    const src = signal([apple, pear]);
    const tracked = trackRuns(toRecord<Product, string>((p) => p.sku)(src));
    tracked.read();
    src.set([apple, pear]);
    tracked.read();
    expect(tracked.runs).toBe(1);
    src.set([apple, { sku: 'pear', price: 15 }]);
    tracked.read();
    expect(tracked.runs).toBe(2);
  });

  it('works with pipe() and from(), and round-trips through from()', () => {
    const src = signal([apple, pear]);
    const prices = pipe(
      src,
      toRecord(
        (p) => p.sku,
        (p) => p.price,
      ),
    );
    expect(prices()).toEqual({ apple: 3, pear: 12 });
    expect(from(src).toRecord((p) => p.sku)()['pear']).toBe(pear);
    expect(
      from(prices)
        .where((e) => e.value > 5)
        .select((e) => e.key)(),
    ).toEqual(['pear']);
  });

  it('types literal keys as optional and string keys as present', () => {
    type Status = 'open' | 'done';
    const tasks = signal<{ status: Status }[]>([{ status: 'open' }]);
    const counts = from(tasks)
      .countBy((t) => t.status)
      .toRecord(
        (e) => e.key,
        (e) => e.value,
      );
    const open: number | undefined = counts().open;
    expect(open).toBe(1);
    expect(counts().done ?? 0).toBe(0);
    // Back through from(): entries of the keys that are there, with plain number values.
    const total = from(counts).sum((e) => e.value);
    expect(total()).toBe(1);
    const bySku = from(signal([apple])).toRecord((p) => p.sku);
    const found: Product = bySku()['apple'] ?? pear;
    expect(found).toBe(apple);
  });
});
