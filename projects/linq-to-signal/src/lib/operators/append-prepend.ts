import { createArrayOperator } from '../core/create-operator';
import type { ArrayOperator } from '../core/types';

/**
 * Adds `value` to the end of the sequence. Keeps duplicates. `value` is a plain value,
 * not a signal; for reactive extra elements use `concat(otherSignal)`.
 *
 * @category Concatenation
 * @linq Append
 *
 * @example
 * pipe(steps, append(finalStep));
 */
export function append<T>(value: T): ArrayOperator<T> {
  return createArrayOperator((items) => [...items, value], { debugName: 'append' });
}

/**
 * Adds `value` to the start of the sequence. Keeps duplicates. `value` is a plain value,
 * not a signal; for reactive extra elements use `concat(otherSignal)`.
 *
 * @category Concatenation
 * @linq Prepend
 *
 * @example
 * pipe(countryNames, prepend('Any'));
 */
export function prepend<T>(value: T): ArrayOperator<T> {
  return createArrayOperator((items) => [value, ...items], { debugName: 'prepend' });
}
