import { signal } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { from } from '../core/from';
import { pipe } from '../core/pipe';
import { exceptBy, intersectBy, unionBy } from './set-operators-by';

interface User {
  readonly id: number;
  readonly name: string;
}

const u = (id: number, name: string): User => ({ id, name });
const byId = (x: User) => x.id;

describe('unionBy', () => {
  it('returns source elements, then elements of other with unseen keys', () => {
    const a = signal([u(1, 'a'), u(2, 'b')]);
    const b = signal([u(2, 'B'), u(3, 'c')]);
    expect(unionBy(b, byId)(a)()).toEqual([u(1, 'a'), u(2, 'b'), u(3, 'c')]);
  });

  it('keeps the first element per key, also within one sequence', () => {
    const a = signal([u(1, 'a'), u(1, 'a2')]);
    const b = signal([u(3, 'c'), u(3, 'c2'), u(1, 'A')]);
    expect(unionBy(b, byId)(a)()).toEqual([u(1, 'a'), u(3, 'c')]);
  });

  it('matches NaN keys', () => {
    const a = signal([{ k: NaN, v: 1 }]);
    const b = signal([{ k: NaN, v: 2 }]);
    expect(unionBy(b, (x: { k: number }) => x.k)(a)()).toEqual([{ k: NaN, v: 1 }]);
  });

  it('calls key once per element of both sequences', () => {
    const key = vi.fn(byId);
    unionBy(signal([u(2, 'B'), u(3, 'c')]), key)(signal([u(1, 'a'), u(2, 'b')]))();
    expect(key).toHaveBeenCalledTimes(4);
  });

  it('reacts to both sources', () => {
    const a = signal([u(1, 'a')]);
    const b = signal([u(2, 'b')]);
    const result = unionBy(b, byId)(a);
    expect(result()).toEqual([u(1, 'a'), u(2, 'b')]);
    a.set([u(2, 'x')]);
    expect(result()).toEqual([u(2, 'x')]);
    b.set([u(3, 'c')]);
    expect(result()).toEqual([u(2, 'x'), u(3, 'c')]);
  });
});

describe('intersectBy', () => {
  const users = signal([u(1, 'a'), u(2, 'b'), u(3, 'c')]);

  it('keeps elements whose key is in keys, in source order', () => {
    expect(intersectBy(signal([3, 1, 9]), byId)(users)()).toEqual([u(1, 'a'), u(3, 'c')]);
  });

  it('keeps only the first element per key', () => {
    const dupes = signal([u(1, 'a'), u(1, 'a2'), u(2, 'b')]);
    expect(intersectBy(signal([1, 1]), byId)(dupes)()).toEqual([u(1, 'a')]);
  });

  it('matches NaN keys', () => {
    const src = signal([{ k: NaN }, { k: 1 }]);
    expect(intersectBy(signal([NaN]), (x: { k: number }) => x.k)(src)()).toEqual([{ k: NaN }]);
  });

  it('calls key once per source element', () => {
    const key = vi.fn(byId);
    intersectBy(signal([1, 2]), key)(users)();
    expect(key).toHaveBeenCalledTimes(3);
  });

  it('reacts to both sources', () => {
    const ids = signal([1]);
    const src = signal([u(1, 'a'), u(2, 'b')]);
    const result = intersectBy(ids, byId)(src);
    expect(result()).toEqual([u(1, 'a')]);
    ids.set([2]);
    expect(result()).toEqual([u(2, 'b')]);
    src.set([u(2, 'x')]);
    expect(result()).toEqual([u(2, 'x')]);
  });
});

describe('exceptBy', () => {
  const users = signal([u(1, 'a'), u(2, 'b'), u(3, 'c')]);

  it('keeps elements whose key is NOT in keys, in source order', () => {
    expect(exceptBy(signal([2, 9]), byId)(users)()).toEqual([u(1, 'a'), u(3, 'c')]);
  });

  it('keeps only the first element per key', () => {
    const dupes = signal([u(1, 'a'), u(1, 'a2'), u(2, 'b')]);
    expect(exceptBy(signal([2]), byId)(dupes)()).toEqual([u(1, 'a')]);
  });

  it('matches NaN keys', () => {
    const src = signal([{ k: NaN }, { k: 1 }]);
    expect(exceptBy(signal([NaN]), (x: { k: number }) => x.k)(src)()).toEqual([{ k: 1 }]);
  });

  it('calls key once per source element', () => {
    const key = vi.fn(byId);
    exceptBy(signal([1]), key)(users)();
    expect(key).toHaveBeenCalledTimes(3);
  });

  it('reacts to both sources', () => {
    const hidden = signal([1]);
    const src = signal([u(1, 'a'), u(2, 'b')]);
    const result = exceptBy(hidden, byId)(src);
    expect(result()).toEqual([u(2, 'b')]);
    hidden.set([]);
    expect(result()).toEqual([u(1, 'a'), u(2, 'b')]);
    src.set([u(3, 'c')]);
    expect(result()).toEqual([u(3, 'c')]);
  });
});

describe('set operators by key: pipe() and from()', () => {
  it('works with pipe() and from()', () => {
    const users = signal([u(1, 'a'), u(2, 'b')]);
    const more = signal([u(3, 'c')]);
    const ids = signal([2]);
    expect(
      pipe(
        users,
        unionBy(more, (x) => x.id),
      )(),
    ).toEqual([u(1, 'a'), u(2, 'b'), u(3, 'c')]);
    expect(
      pipe(
        users,
        intersectBy(ids, (x) => x.id),
      )(),
    ).toEqual([u(2, 'b')]);
    expect(from(users).unionBy(more, (x) => x.id)()).toEqual([u(1, 'a'), u(2, 'b'), u(3, 'c')]);
    expect(from(users).intersectBy(ids, (x) => x.id)()).toEqual([u(2, 'b')]);
    expect(
      from(users)
        .exceptBy(ids, (x) => x.id)
        .select((x) => x.name)(),
    ).toEqual(['a']);
  });
});
