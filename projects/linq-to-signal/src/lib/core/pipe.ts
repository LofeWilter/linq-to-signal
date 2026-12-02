import type { Signal } from '@angular/core';
import type { Operator } from './types';

/**
 * Tree-shakable form of the API:
 *
 * ```ts
 * const names = pipe(users, where(u => u.active), select(u => u.name));
 * ```
 */
export function pipe<A>(source: Signal<A>): Signal<A>;
export function pipe<A, B>(source: Signal<A>, op1: Operator<A, B>): Signal<B>;
export function pipe<A, B, C>(
  source: Signal<A>,
  op1: Operator<A, B>,
  op2: Operator<B, C>,
): Signal<C>;
export function pipe<A, B, C, D>(
  source: Signal<A>,
  op1: Operator<A, B>,
  op2: Operator<B, C>,
  op3: Operator<C, D>,
): Signal<D>;
export function pipe<A, B, C, D, E>(
  source: Signal<A>,
  op1: Operator<A, B>,
  op2: Operator<B, C>,
  op3: Operator<C, D>,
  op4: Operator<D, E>,
): Signal<E>;
export function pipe<A, B, C, D, E, F>(
  source: Signal<A>,
  op1: Operator<A, B>,
  op2: Operator<B, C>,
  op3: Operator<C, D>,
  op4: Operator<D, E>,
  op5: Operator<E, F>,
): Signal<F>;
export function pipe<A, B, C, D, E, F, G>(
  source: Signal<A>,
  op1: Operator<A, B>,
  op2: Operator<B, C>,
  op3: Operator<C, D>,
  op4: Operator<D, E>,
  op5: Operator<E, F>,
  op6: Operator<F, G>,
): Signal<G>;
export function pipe(
  source: Signal<unknown>,
  ...operators: Operator<unknown, unknown>[]
): Signal<unknown>;
export function pipe(
  source: Signal<unknown>,
  ...operators: Operator<unknown, unknown>[]
): Signal<unknown> {
  return operators.reduce((signal, op) => op(signal), source);
}
