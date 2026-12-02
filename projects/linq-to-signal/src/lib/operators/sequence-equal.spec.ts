import { signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { sequenceEqual } from './sequence-equal';

describe('sequenceEqual', () => {
  it('is true for equal contents in the same order', () => {
    expect(sequenceEqual(signal([1, 2, 3]))(signal([1, 2, 3]))()).toBe(true);
  });

  it('is false for different contents or order', () => {
    expect(sequenceEqual(signal([1, 2, 4]))(signal([1, 2, 3]))()).toBe(false);
    expect(sequenceEqual(signal([3, 2, 1]))(signal([1, 2, 3]))()).toBe(false);
  });

  it('is false for different lengths', () => {
    expect(sequenceEqual(signal([1, 2]))(signal([1, 2, 3]))()).toBe(false);
    expect(sequenceEqual(signal([1, 2, 3]))(signal([1, 2]))()).toBe(false);
  });

  it('is true for two empty sequences', () => {
    expect(sequenceEqual(signal<number[]>([]))(signal<number[]>([]))()).toBe(true);
  });

  it('uses SameValueZero: NaN equals NaN, 0 equals -0', () => {
    expect(sequenceEqual(signal([NaN]))(signal([NaN]))()).toBe(true);
    expect(sequenceEqual(signal([-0]))(signal([0]))()).toBe(true);
  });

  it('compares objects by reference by default', () => {
    expect(sequenceEqual(signal([{ id: 1 }]))(signal([{ id: 1 }]))()).toBe(false);
  });

  it('uses a custom comparer', () => {
    const byId = (a: { id: number }, b: { id: number }) => a.id === b.id;
    const a = signal([{ id: 1 }, { id: 2 }]);
    expect(sequenceEqual(signal([{ id: 1 }, { id: 2 }]), byId)(a)()).toBe(true);
    expect(sequenceEqual(signal([{ id: 1 }, { id: 3 }]), byId)(a)()).toBe(false);
  });

  it('reacts to both sources', () => {
    const first = signal([1, 2]);
    const second = signal([1, 2]);
    const equal = sequenceEqual(second)(first);
    expect(equal()).toBe(true);
    first.set([1, 3]);
    expect(equal()).toBe(false);
    second.set([1, 3]);
    expect(equal()).toBe(true);
  });

  it('works with pipe() and from()', () => {
    const src = signal([1, 2]);
    const other = signal([1, 2]);
    expect(pipe(src, sequenceEqual(other))()).toBe(true);
    expect(from(src).sequenceEqual(other)()).toBe(true);
    expect(
      from(src)
        .select((x) => x * 2)
        .sequenceEqual(other)(),
    ).toBe(false);
  });
});
