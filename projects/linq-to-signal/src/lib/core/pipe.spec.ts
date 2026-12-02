import { computed, signal } from '@angular/core';
import type { Signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { createArrayOperator, createScalarOperator, unwrap } from './create-operator';
import { from } from './from';
import { pipe } from './pipe';

// A custom operator, written the same way the built-in ones are.
const double = createArrayOperator<number>((items) => items.map((x) => x * 2));
const total = createScalarOperator<number, number>((items) => items.reduce((a, b) => a + b, 0));

describe('pipe + createArrayOperator/createScalarOperator', () => {
  it('chains operators left to right', () => {
    expect(pipe(signal([1, 2]), double, double)()).toEqual([4, 8]);
    expect(pipe(signal([1, 2]), double, total)()).toBe(6);
  });

  it('returns the source when no operators are given', () => {
    const src = signal([1]);
    expect(pipe(src)).toBe(src);
  });
});

describe('unwrap', () => {
  it('reads plain values and signals', () => {
    expect(unwrap(1)).toBe(1);
    expect(unwrap(signal(2))).toBe(2);
    const s: Signal<number> = computed(() => 3);
    expect(unwrap(s)).toBe(3);
  });
});

describe('from', () => {
  it('is a signal of the source and does not touch the caller signal', () => {
    const src = signal([1, 2]);
    const q = from(src);
    expect(q()).toEqual([1, 2]);
    expect('where' in src).toBe(false);
    src.set([3]);
    expect(q()).toEqual([3]);
  });
});
