import { computed, isSignal } from '@angular/core';
import type { ValueOrSignal, ArrayOperator, ScalarOperator } from './types';
import { shallowArrayEqual } from './equality';

export interface ArrayOperatorOptions<R> {
  /** Overrides the default shallow equality of the produced array. */
  readonly equal?: (a: readonly R[], b: readonly R[]) => boolean;
  /** Shows up in Angular DevTools. */
  readonly debugName?: string;
}

export interface ScalarOperatorOptions<R> {
  /** Defaults to `Object.is` (Angular's default). */
  readonly equal?: (a: R, b: R) => boolean;
  readonly debugName?: string;
}

/**
 * Builds an array -> array operator.
 *
 * `project` runs inside a `computed`, so every signal it reads (the source, but
 * also signals read inside user lambdas or passed as parameters) is tracked.
 * The result is compared with `shallowArrayEqual` unless `equal` is given.
 *
 * `project` must be pure and must NOT mutate its input.
 */
export function createArrayOperator<T, R = T>(
  project: (items: readonly T[]) => readonly R[],
  options: ArrayOperatorOptions<R> = {},
): ArrayOperator<T, R> {
  const { equal = shallowArrayEqual, debugName } = options;
  return (source) => computed(() => project(source()), { equal, debugName });
}

/** Builds an array -> single value operator (count, sum, firstOrDefault, ...). */
export function createScalarOperator<T, R>(
  project: (items: readonly T[]) => R,
  options: ScalarOperatorOptions<R> = {},
): ScalarOperator<T, R> {
  const { equal = Object.is, debugName } = options;
  return (source) => computed(() => project(source()), { equal, debugName });
}

/**
 * Reads a `ValueOrSignal`. Call it INSIDE the `project` function so the
 * signal (if it is one) gets tracked.
 */
export function unwrap<T>(value: ValueOrSignal<T>): T {
  return isSignal(value) ? value() : value;
}
