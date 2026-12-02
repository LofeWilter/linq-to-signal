import { signal } from '@angular/core';
import type { WritableSignal } from '@angular/core';
import { shallowArrayEqual } from './equality';
import { from, toQuery } from './from';
import type { Query } from './from';

/**
 * A `Query` that owns its array: a real `WritableSignal<readonly T[]>` with every query method.
 * Only this root is writable. Every operator on it returns a read-only `Query`.
 */
export interface WritableQuery<T> extends Query<T>, WritableSignal<readonly T[]> {
  /**
   * Appends `items`. Sets a new array, so it never mutates the current one, and does nothing
   * when `items` is empty.
   *
   * @example
   * todos.push({ id: 3, done: false });
   */
  push(...items: T[]): void;
  /** A read-only `Query` view of this array, for exposing the state without `set`. */
  asReadonly(): Query<T>;
}

export interface QuerySignalOptions {
  readonly debugName?: string;
}

/**
 * Creates array state you can query directly, like `signal()` creates state you can read.
 * The result is a `WritableSignal<readonly T[]>` (`set`, `update`, `asReadonly`) that also
 * has every query method, plus `push`. Use `from()` instead for state you do not own, such
 * as a resource or another component's signal.
 *
 * Writes use shallow array equality: setting an array with the same elements in the same
 * order does not notify anything.
 *
 * @category Sources
 * @linq List<T>
 * @linqDiff Every write replaces the array: `push`, `set` and `update` give the signal a new
 * array, where `List<T>.Add` changes the list in place. Changing the array itself (for example
 * `todos().push(x)`) is not seen by anything.
 * @linqDiff There is no `Remove` or `Insert`: use `update`, for example
 * `todos.update((xs) => xs.filter((t) => t.id !== id))`.
 *
 * @example
 * readonly todos = querySignal<Todo>([]);
 * readonly open = this.todos.where((t) => !t.done); // read-only
 *
 * add(todo: Todo) {
 *   this.todos.push(todo);
 * }
 *
 * @example
 * readonly selected = querySignal<number>([]);
 * readonly hasSelection = this.selected.any();
 *
 * clear() {
 *   this.selected.set([]);
 * }
 */
export function querySignal<T>(
  initial: readonly T[] = [],
  options?: QuerySignalOptions,
): WritableQuery<T> {
  const state = signal<readonly T[]>(initial, {
    equal: shallowArrayEqual,
    debugName: options?.debugName ?? 'querySignal',
  });
  let view: Query<T> | undefined;
  return Object.assign(toQuery(state), {
    push: (...items: T[]) => {
      if (items.length) state.update((xs) => [...xs, ...items]);
    },
    asReadonly: () => (view ??= from(state)),
  }) as unknown as WritableQuery<T>;
}
