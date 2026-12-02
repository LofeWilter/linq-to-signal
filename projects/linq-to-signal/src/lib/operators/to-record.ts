import { createScalarOperator } from '../core/create-operator';
import { recordEqual } from '../core/equality';
import type { KeySelector, RecordOf, ScalarOperator, Selector } from '../core/types';

/**
 * A plain object from `key(item)` to the element, or to `value(item, index)`: the same as
 * `toMap`, but usable in JSON and with `record[key]` / `record.key` in templates. Keys must be
 * strings or numbers; numbers become strings, as in any JavaScript object. Reading the result
 * throws a `TypeError` for any other key (including `null` / `undefined`) and an `Error` on a
 * duplicate key, since a silent last-wins would lose data. Empty -> `{}`. With literal keys
 * (`'open' | 'done'`) the result's values are optional, since a key may not occur in the data:
 * read them with `record.done ?? 0`. `key` runs once per element. A recomputation that yields the same entries in the same order does not notify
 * downstream.
 *
 * @category Conversion
 * @linq ToDictionary
 * @linqDiff Returns a plain object, so keys are strings: a number key `1` is stored as `'1'`, and
 * `1` and `'1'` count as duplicates. Use `toMap` to keep key types.
 * @linqDiff Keys iterate in JavaScript object order: integer-like keys first, ascending, then the
 * others in insertion order. The order of a .NET `Dictionary` is not guaranteed.
 *
 * @example
 * const pricesBySku = pipe(products, toRecord((p) => p.sku, (p) => p.price)); // { a1: 3, b7: 12 }
 * // Counts by name, for a template: {{ counts().open ?? 0 }} open
 * const counts = pipe(tasks, countBy((t) => t.status), toRecord((e) => e.key, (e) => e.value));
 */
export function toRecord<T, K extends string | number>(
  key: KeySelector<T, K>,
): ScalarOperator<T, RecordOf<K, T>>;
export function toRecord<T, K extends string | number, V>(
  key: KeySelector<T, K>,
  value: Selector<T, V>,
): ScalarOperator<T, RecordOf<K, V>>;
export function toRecord<T, K extends string | number, V>(
  key: KeySelector<T, K>,
  value?: Selector<T, V>,
): ScalarOperator<T, RecordOf<K, T | V>> {
  return createScalarOperator(
    (items) => {
      const record = {} as Record<K, T | V>;
      for (const [i, item] of items.entries()) {
        const k = key(item);
        if (typeof k !== 'string' && typeof k !== 'number') {
          throw new TypeError(`toRecord: a key must be a string or a number, got ${String(k)}`);
        }
        if (Object.hasOwn(record, k)) throw new Error(`toRecord: duplicate key ${String(k)}`);
        // defineProperty, so a "__proto__" key is stored like any other key.
        Object.defineProperty(record, k, {
          value: value ? value(item, i) : item,
          enumerable: true,
          writable: true,
          configurable: true,
        });
      }
      return record as RecordOf<K, T | V>;
    },
    { equal: recordEqual, debugName: 'toRecord' },
  );
}
