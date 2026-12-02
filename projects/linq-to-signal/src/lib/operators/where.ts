import { createArrayOperator } from '../core/create-operator';
import type { ArrayOperator, Predicate, TypeGuard } from '../core/types';

/**
 * Keeps the elements that match `predicate`. With a type guard, the result
 * element type is narrowed to `S` (replaces LINQ `OfType` / `Cast`).
 *
 * @category Filtering
 * @linq Where
 *
 * @example
 * pipe(users, where((u) => u.age >= minAge()));
 * pipe(users, where((u): u is Admin => u.role === 'admin')); // Signal<readonly Admin[]>
 */
export function where<T, S extends T>(predicate: TypeGuard<T, S>): ArrayOperator<T, S>;
export function where<T>(predicate: Predicate<T>): ArrayOperator<T>;
export function where<T>(predicate: Predicate<T>): ArrayOperator<T> {
  return createArrayOperator((items) => items.filter(predicate), { debugName: 'where' });
}
