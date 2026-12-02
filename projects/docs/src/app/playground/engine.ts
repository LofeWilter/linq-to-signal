import { computed, isSignal, signal } from '@angular/core';
import type { Signal, WritableSignal } from '@angular/core';
import * as lib from 'linq-to-signal';
import { inline } from './format';

/** A result made safe to post between threads and to show: no functions, classes or cycles. */
export type Plain =
  | null
  | boolean
  | number
  | string
  | { readonly $: 'undefined' }
  | { readonly $: 'function'; readonly name: string }
  | { readonly $: 'map'; readonly entries: readonly (readonly [Plain, Plain])[] }
  | { readonly $: 'set'; readonly values: readonly Plain[] }
  | { readonly $: 'group'; readonly key: Plain; readonly items: readonly Plain[] }
  | readonly Plain[]
  | { readonly [key: string]: Plain };

/** One recorded operator call (or the chain's start) and what it returned. */
export type StepResult =
  | { readonly label: string; readonly ok: true; readonly value: Plain; readonly changed?: boolean }
  | {
      readonly label: string;
      readonly ok: false;
      readonly error: string;
      readonly cause: 'own' | 'earlier';
    };

export interface RunResult {
  readonly steps: readonly StepResult[];
  /** Why the code could not run (a syntax error, a wrong call), shown after the steps it got through. */
  readonly error?: string;
}

/** Turns any value into a `Plain` one. */
export function toPlain(v: unknown, depth = 0): Plain {
  if (v === undefined) return { $: 'undefined' };
  if (v === null || typeof v === 'boolean' || typeof v === 'string') return v;
  if (typeof v === 'number') return v;
  if (typeof v === 'function') return { $: 'function', name: v.name || 'anonymous' };
  if (typeof v !== 'object') return String(v);
  if (depth > 6) return '…';
  if (v instanceof Map)
    return {
      $: 'map',
      entries: [...v].map(([k, x]) => [toPlain(k, depth + 1), toPlain(x, depth + 1)] as const),
    };
  if (v instanceof Set) return { $: 'set', values: [...v].map((x) => toPlain(x, depth + 1)) };
  if (Array.isArray(v)) return v.map((x) => toPlain(x, depth + 1));
  const o = v as Record<string, unknown>;
  if ('key' in o && Array.isArray(o['items']) && Symbol.iterator in o) {
    return {
      $: 'group',
      key: toPlain(o['key'], depth + 1),
      items: (o['items'] as unknown[]).map((x) => toPlain(x, depth + 1)),
    };
  }
  return Object.fromEntries(Object.entries(o).map(([k, x]) => [k, toPlain(x, depth + 1)]));
}

const message = (e: unknown) => (e instanceof Error ? `${e.name}: ${e.message}` : String(e));

const NOT_OPERATORS = new Set([
  'from',
  'querySignal',
  'pipe',
  'asc',
  'desc',
  'defaultCompare',
  'shallowArrayEqual',
  'createArrayOperator',
  'createScalarOperator',
  'unwrap',
]);
/** Every operator name, including the ones that exist only on an ordered query. */
export const OPERATOR_NAMES: ReadonlySet<string> = new Set([
  ...Object.keys(lib).filter((k) => !NOT_OPERATORS.has(k)),
  'thenBy',
  'thenByDescending',
]);

interface Recorded {
  readonly label: string;
  readonly signal: Signal<unknown>;
}

/**
 * Runs the visitor's code with a recording `from` and `pipe`: every operator call on the chain
 * is kept with its arguments, so each intermediate state can be shown under the editor. The code
 * is evaluated as written; nothing parses it.
 */
export class Chain {
  private readonly source: WritableSignal<unknown>;
  private readonly other: WritableSignal<readonly unknown[]>;
  private readonly recorded: readonly Recorded[] = [];
  private readonly error?: string;
  private readonly observers: Signal<unknown>[] = [];
  private readonly versions: number[] = [];

  /** `source` is an array, `Set`, `Map` or plain object; `other` is an array. */
  constructor(source: unknown, other: readonly unknown[], code: string) {
    this.source = signal(source);
    this.other = signal(other);

    const histories = new WeakMap<object, readonly Recorded[]>();
    const opLabels = new WeakMap<object, string>();
    let latest: readonly Recorded[] = [];

    const argText = (a: unknown): string => {
      if (a === this.source) return 'source';
      if (a === this.other) return 'other';
      if (typeof a === 'function') {
        const known = histories.get(a);
        if (known) return known.map((r) => r.label).join('');
        return isSignal(a) ? 'signal(…)' : a.toString();
      }
      return inline(toPlain(a));
    };

    const record = (history: readonly Recorded[], label: string, out: unknown): unknown => {
      const next = [...history, { label, signal: out as Signal<unknown> }];
      latest = next;
      return isQuery(out) ? track(out, next) : finalValue(out, next, label);
    };

    // A query: operator methods record their call and return a tracked query.
    const track = (query: object, history: readonly Recorded[]): unknown => {
      const proxy = new Proxy(query, {
        get: (target, prop, receiver) => {
          const value: unknown = Reflect.get(target, prop, receiver);
          if (typeof prop !== 'string' || !OPERATOR_NAMES.has(prop)) return value;
          if (typeof value !== 'function') {
            const last = history.at(-1)?.label ?? '';
            throw new TypeError(
              prop.startsWith('thenBy')
                ? `.${prop}() only works right after .orderBy(), .orderByDescending() or another .thenBy(), not after ${last}.`
                : `There is no .${prop}() here.`,
            );
          }
          return (...args: unknown[]) =>
            record(
              history,
              `.${prop}(${args.map(argText).join(', ')})`,
              (value as (...a: unknown[]) => unknown).apply(target, args),
            );
        },
      });
      histories.set(proxy, history);
      return proxy;
    };

    // A single value (count, firstOrDefault...): any further operator call is explained.
    const finalValue = (out: unknown, history: readonly Recorded[], label: string): unknown => {
      if (typeof out !== 'function') return out;
      const proxy = new Proxy(out, {
        get: (target, prop, receiver) => {
          if (typeof prop === 'string' && OPERATOR_NAMES.has(prop)) {
            throw new TypeError(
              `${label} returns one value, not a query, so .${prop}() cannot follow it. Put it last.`,
            );
          }
          return Reflect.get(target, prop, receiver);
        },
      });
      histories.set(proxy, history);
      return proxy;
    };

    const from = (src: unknown, ...rest: unknown[]) =>
      record(
        [],
        `from(${[src, ...rest].map(argText).join(', ')})`,
        (lib.from as (...a: unknown[]) => unknown)(src, ...rest),
      );

    const pipe = (src: unknown, ...ops: ((s: unknown) => unknown)[]) => {
      const start = isSignal(src) ? src() : src;
      if (!Array.isArray(start)) {
        throw new TypeError(
          `pipe() takes an array signal. For a Set, Map or object, start with from(): pipe(from(${argText(src)}), …).`,
        );
      }
      let history: readonly Recorded[] = [
        { label: `pipe(${argText(src)})`, signal: src as Signal<unknown> },
      ];
      latest = history;
      let current = src;
      for (const op of ops) {
        current = op(current);
        history = [
          ...history,
          { label: opLabels.get(op) ?? 'operator', signal: current as Signal<unknown> },
        ];
        latest = history;
      }
      return finalValue(current, history, history.at(-1)?.label ?? '');
    };

    // Pipeable operators remember how they were called, for pipe()'s labels.
    const pipeable = Object.fromEntries(
      [...OPERATOR_NAMES]
        .filter((name) => typeof (lib as Record<string, unknown>)[name] === 'function')
        .map((name) => [
          name,
          (...args: unknown[]) => {
            const op = ((lib as Record<string, unknown>)[name] as (...a: unknown[]) => object)(
              ...args,
            );
            opLabels.set(op, `${name}(${args.map(argText).join(', ')})`);
            return op;
          },
        ]),
    );

    const scope: Record<string, unknown> = {
      ...lib,
      ...pipeable,
      from,
      pipe,
      signal,
      computed,
      source: this.source,
      other: this.other,
    };
    const names = Object.keys(scope);
    const values = names.map((n) => scope[n]);

    let result: unknown;
    try {
      let fn: (...a: unknown[]) => unknown;
      try {
        fn = new Function(...names, `"use strict"; return (${code}\n);`) as typeof fn;
      } catch {
        // Not a single expression: run it as statements, with a `return`.
        fn = new Function(...names, `"use strict"; ${code}`) as typeof fn;
      }
      result = fn(...values);
    } catch (e) {
      this.error = message(e);
    }

    const history = (typeof result === 'function' && histories.get(result)) || latest;
    this.recorded = history;
    if (
      !this.error &&
      result !== undefined &&
      !(typeof result === 'function' && histories.has(result))
    ) {
      this.recorded = [
        ...history,
        { label: 'result', signal: isSignal(result) ? result : signal(result) },
      ];
    }
    if (!this.error && !this.recorded.length)
      this.error = 'The code returned nothing. Start it with from(source).';
    this.recorded.forEach((r, i) => {
      this.versions[i] = 0;
      this.observers[i] = computed(() => {
        this.versions[i] = (this.versions[i] ?? 0) + 1;
        return r.signal();
      });
    });
  }

  /** Reads every recorded step. A step that throws stops the steps after it. */
  results(before?: readonly number[]): RunResult {
    const steps: StepResult[] = [];
    let thrown: unknown;
    for (const [i, r] of this.recorded.entries()) {
      try {
        const value = this.observers[i]?.();
        steps.push({
          label: r.label,
          ok: true,
          value: toPlain(value),
          changed: before ? before[i] !== this.versions[i] : undefined,
        });
      } catch (e) {
        // Angular rethrows an upstream error from every step below it.
        if (thrown !== undefined && e === thrown) {
          steps.push({
            label: r.label,
            ok: false,
            error: 'Not run: an earlier step threw.',
            cause: 'earlier',
          });
        } else {
          steps.push({ label: r.label, ok: false, error: message(e), cause: 'own' });
          thrown = e;
        }
      }
    }
    return { steps, error: this.error };
  }

  /**
   * Changes the first source item (for a `Map` or object, the first value) to a changed copy,
   * never a mutation, and reads every step again.
   */
  change(): RunResult {
    const before = [...this.versions];
    this.source.update(bumpFirst);
    return this.results(before);
  }

  /** The source as it is now (after any change()). */
  sourceValue(): Plain {
    return toPlain(this.source());
  }
}

/** A query (not a single value): it has operator methods. */
const isQuery = (v: unknown): v is object =>
  typeof v === 'function' && typeof (v as { where?: unknown }).where === 'function';

/** A copy of an array, `Set`, `Map` or object whose first item (or value) is bumped. */
export function bumpFirst(source: unknown): unknown {
  if (Array.isArray(source)) {
    return source.length ? [bump(source[0]), ...source.slice(1)] : source;
  }
  if (source instanceof Set) {
    const [first, ...rest] = source;
    return source.size ? new Set([bump(first), ...rest]) : source;
  }
  if (source instanceof Map) {
    const [first, ...rest] = source;
    return first ? new Map([[first[0], bump(first[1])], ...rest]) : source;
  }
  if (source && typeof source === 'object') {
    const [key] = Object.keys(source);
    const o = source as Record<string, unknown>;
    return key === undefined ? source : { ...o, [key]: bump(o[key]) };
  }
  return source;
}

/** A changed copy of a value: the first number goes up by one, else the first string gets a "!". */
export function bump(v: unknown): unknown {
  if (typeof v === 'number') return v + 1;
  if (typeof v === 'string') return `${v}!`;
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    const o = v as Record<string, unknown>;
    const key =
      Object.keys(o).find((k) => typeof o[k] === 'number') ??
      Object.keys(o).find((k) => typeof o[k] === 'string');
    if (key) return { ...o, [key]: bump(o[key]) };
  }
  return v;
}
