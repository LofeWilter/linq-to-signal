/**
 * `true` when both arrays have the same length and the same elements in the same order.
 * Elements are compared with `itemEqual` (default `Object.is`).
 *
 * Used as the `equal` option of every array-producing `computed`, so a step that
 * produces "the same" array again does not notify anything downstream. Pass `itemEqual`
 * to compare one level deeper when a step creates new element objects on every run
 * (see `groupBy` and `zip`).
 */
export function shallowArrayEqual<T>(
  a: readonly T[],
  b: readonly T[],
  itemEqual: (x: T, y: T) => boolean = Object.is,
): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  // Hot path (runs on every recomputation): call Object.is directly so the engine can inline it.
  if (itemEqual === Object.is) {
    for (let i = 0; i < a.length; i++) {
      if (!Object.is(a[i], b[i])) return false;
    }
    return true;
  }
  for (let i = 0; i < a.length; i++) {
    if (!itemEqual(a[i] as T, b[i] as T)) return false;
  }
  return true;
}

/**
 * SameValueZero, the equality of `Map`, `Set` and `includes`: like `===`, except that
 * `NaN` equals `NaN`. `0` equals `-0`.
 */
export function sameValueZero(a: unknown, b: unknown): boolean {
  return a === b || (Number.isNaN(a) && Number.isNaN(b));
}

/**
 * `true` when both maps have the same size and the same entries in the same iteration order
 * (keys by `Object.is`, values by `valueEqual`). Order matters because templates iterate maps.
 */
export function mapEqual<K, V>(
  a: ReadonlyMap<K, V>,
  b: ReadonlyMap<K, V>,
  valueEqual: (x: V, y: V) => boolean = Object.is,
): boolean {
  if (a === b) return true;
  if (a.size !== b.size) return false;
  const others = b.entries();
  for (const [key, value] of a) {
    const next = others.next();
    if (next.done) return false;
    const [otherKey, otherValue] = next.value;
    if (!Object.is(key, otherKey) || !valueEqual(value, otherValue)) return false;
  }
  return true;
}

/**
 * `true` when both objects have the same own enumerable keys in the same order, with the same
 * values (`Object.is`). Order matters because templates iterate objects with `keyvalue`.
 */
export function recordEqual(a: object, b: object): boolean {
  if (a === b) return true;
  const keys = Object.keys(a);
  const others = Object.keys(b);
  if (keys.length !== others.length) return false;
  const x = a as Readonly<Record<string, unknown>>;
  const y = b as Readonly<Record<string, unknown>>;
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i] as string;
    if (key !== others[i] || !Object.is(x[key], y[key])) return false;
  }
  return true;
}

/** `true` when both sets have the same size and every member of `a` is in `b`. Order is ignored. */
export function setEqual<T>(a: ReadonlySet<T>, b: ReadonlySet<T>): boolean {
  if (a === b) return true;
  if (a.size !== b.size) return false;
  for (const member of a) if (!b.has(member)) return false;
  return true;
}
