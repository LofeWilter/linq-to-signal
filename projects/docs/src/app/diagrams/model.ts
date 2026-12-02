import { isSignal } from '@angular/core';
import * as lib from 'linq-to-signal';
import { TEAM_CATEGORY, sampleSignals, samples, singles } from './data';
import type { SampleName } from './data';

/**
 * A diagram spec. `code` is evaluated against the real library with the sample data in scope,
 * so the picture always shows what the shown code returns.
 */
export interface DiagramSpec {
  /** The call shown above the diagram, evaluated as is. */
  readonly code: string;
  /** Sample sets drawn as sources; default: the first sample name the code uses. */
  readonly sources?: readonly SampleName[];
  /** The field the operator reads, highlighted in every item. */
  readonly field?: string;
  /** Draw `[a, b]` results as pairs (zip, joins) instead of nested lists. */
  readonly pairs?: boolean;
  /** Turn a custom result element into a group (`groupJoin` results). */
  readonly groupOf?: (value: unknown) => { key: unknown; items: readonly unknown[]; of?: unknown };
  /** For a single-value result: which source items the operator looked at and kept. */
  readonly matched?: (item: never) => boolean;
  /** For results that are new values: the source index each result element came from. */
  readonly sourceOf?: readonly number[];
}

export interface Field {
  readonly name: string;
  readonly value: string;
  readonly hot: boolean;
}

export interface Node {
  readonly id: string;
  readonly kind: 'item' | 'value';
  readonly label: string;
  readonly category: number;
  readonly fields: readonly Field[];
  /** Ids of the source nodes this node came from (wires). */
  readonly from: readonly string[];
  readonly dropped: boolean;
}

export interface Source {
  readonly name: string;
  readonly nodes: readonly Node[];
}

export interface Group {
  readonly id: string;
  readonly key: string;
  readonly category: number;
  readonly from: readonly string[];
  readonly nodes: readonly Node[];
}

export type Result =
  | { readonly kind: 'stack'; readonly nodes: readonly Node[] }
  | { readonly kind: 'groups'; readonly groups: readonly Group[] }
  | { readonly kind: 'pairs'; readonly pairs: readonly { left: Node; right: Node }[] }
  | { readonly kind: 'entries'; readonly entries: readonly { key: string; node: Node }[] }
  | {
      readonly kind: 'scalar';
      readonly type: string;
      readonly value: string;
      readonly node?: Node;
    };

export interface DiagramModel {
  readonly code: string;
  readonly sources: readonly Source[];
  readonly result: Result;
  readonly resultLabel: string;
  /** The whole diagram as one line of text, for screen readers. */
  readonly text: string;
}

const scope: Record<string, unknown> = { ...lib, ...sampleSignals, ...singles };
const scopeNames = Object.keys(scope);
const scopeValues = scopeNames.map((n) => scope[n]);

/** Runs `code` with the library and the sample data in scope and returns the value it reads. */
export function evaluate(code: string): unknown {
  const fn = new Function(...scopeNames, `"use strict"; return (${code});`) as (
    ...args: unknown[]
  ) => unknown;
  const out = fn(...scopeValues);
  return isSignal(out) ? out() : out;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

function show(v: unknown): string {
  if (typeof v === 'string') return v;
  if (v === undefined) return 'undefined';
  if (typeof v === 'number') return Number.isInteger(v) ? String(v) : v.toFixed(1);
  if (isObject(v) && typeof v['name'] === 'string') return v['name'];
  return String(v);
}

function categoryOf(v: unknown): number {
  if (typeof v === 'string') return TEAM_CATEGORY[v] ?? 0;
  if (!isObject(v)) return 0;
  const team = typeof v['team'] === 'string' ? v['team'] : v['name'];
  return typeof team === 'string' ? (TEAM_CATEGORY[team] ?? 5) : 0;
}

function fieldsOf(v: unknown, field: string | undefined): Field[] {
  if (!isObject(v)) return [];
  const names = 'age' in v ? ['age', 'team'] : 'floor' in v ? ['floor'] : [];
  if (field && field !== 'name' && field in v && !names.includes(field)) names.push(field);
  return names.map((name) => ({ name, value: show(v[name]), hot: name === field }));
}

export function buildModel(spec: DiagramSpec): DiagramModel {
  const used = (Object.keys(samples) as SampleName[]).filter((n) =>
    new RegExp(`\\b${n}\\b`).test(spec.code),
  );
  const sourceNames = spec.sources ?? used.slice(0, 1);

  // Source nodes, and an identity map from source objects (and primitive positions) to node ids.
  const identity = new Map<unknown, string>();
  const sources = sourceNames.map((name) => {
    const nodes = samples[name].map((v: unknown, i: number): Node => {
      const id = `${name}:${i}`;
      if (isObject(v) && !identity.has(v)) identity.set(v, id);
      return {
        id,
        kind: isObject(v) ? 'item' : 'value',
        label: show(v),
        category: categoryOf(v),
        fields: fieldsOf(v, spec.field),
        from: [],
        dropped: false,
      };
    });
    return { name, nodes };
  });
  const primary = sources[0]?.nodes ?? [];
  // Primitive source values, for matching primitive results back to where they came from.
  const primitives = sources.flatMap((s) =>
    s.nodes
      .map((n, i) => ({ id: n.id, value: samples[s.name][i] as unknown }))
      .filter((p) => !isObject(p.value)),
  );
  const usedPrimitives = new Set<string>();

  let counter = 0;
  const node = (v: unknown, index: number, total: number): Node => {
    const id = `out:${counter++}`;
    let from: string[] = [];
    const known = isObject(v) ? identity.get(v) : undefined;
    if (known) from = [known];
    else if (spec.sourceOf) {
      const src = primary[spec.sourceOf[index] ?? -1];
      if (src) from = [src.id];
    } else if (
      !isObject(v) &&
      primitives.some((p) => !usedPrimitives.has(p.id) && Object.is(p.value, v))
    ) {
      const match = primitives.find((p) => !usedPrimitives.has(p.id) && Object.is(p.value, v));
      if (match) {
        usedPrimitives.add(match.id);
        from = [match.id];
      }
    } else if (!isObject(v) && total === primary.length && primary[index]) {
      from = [primary[index].id];
    }
    return {
      id,
      kind: isObject(v) ? 'item' : 'value',
      label: show(v),
      category: categoryOf(v),
      fields: fieldsOf(v, spec.field),
      from,
      dropped: false,
    };
  };

  const value = evaluate(spec.code);
  let result: Result;
  let resultLabel: string;

  if (value instanceof Map) {
    const entries = [...value.entries()];
    if (entries.every(([, v]) => Array.isArray(v))) {
      result = {
        kind: 'groups',
        groups: entries.map(([key, items]: [unknown, unknown[]], g) => ({
          id: `group:${g}`,
          key: show(key),
          category: categoryOf(key),
          from: [],
          nodes: items.map((v, i) => node(v, i, -1)),
        })),
      };
      resultLabel = `Result · ${entries.length} keys`;
    } else {
      result = {
        kind: 'entries',
        entries: entries.map(([k, v], i) => ({ key: show(k), node: node(v, i, -1) })),
      };
      resultLabel = `Result · Map of ${entries.length}`;
    }
  } else if (value instanceof Set) {
    const items = [...value];
    result = { kind: 'stack', nodes: items.map((v, i) => node(v, i, -1)) };
    resultLabel = `Result · Set of ${items.length}`;
  } else if (Array.isArray(value)) {
    const items: readonly unknown[] = value;
    if (spec.groupOf || items.every((v) => isObject(v) && 'key' in v && 'items' in v)) {
      const groups = items.map((v, g) => {
        const grp = spec.groupOf
          ? spec.groupOf(v)
          : (v as { key: unknown; items: readonly unknown[] });
        const of = 'of' in grp ? identity.get(grp.of) : undefined;
        return {
          id: `group:${g}`,
          key: show(grp.key),
          category: categoryOf(grp.key),
          from: of ? [of] : [],
          nodes: grp.items.map((x, i) => node(x, i, -1)),
        };
      });
      result = { kind: 'groups', groups };
      resultLabel = `Result · ${groups.length} groups`;
    } else if (items.length && items.every((v) => Array.isArray(v))) {
      if (spec.pairs) {
        result = {
          kind: 'pairs',
          pairs: (items as unknown[][]).map((pair, i) => ({
            left: node(pair[0], i, -1),
            right: node(pair[1], i, -1),
          })),
        };
        resultLabel = `Result · ${items.length} pairs`;
      } else {
        result = {
          kind: 'groups',
          groups: (items as unknown[][]).map((chunk, g) => ({
            id: `group:${g}`,
            key: `[${g}]`,
            category: 0,
            from: [],
            nodes: chunk.map((x, i) => node(x, i, -1)),
          })),
        };
        resultLabel = `Result · ${items.length} arrays`;
      }
    } else if (items.every((v) => isObject(v) && 'key' in v && 'value' in v)) {
      const kv = items as { key: unknown; value: unknown }[];
      result = {
        kind: 'entries',
        entries: kv.map((e, i) => ({ key: show(e.key), node: node(e.value, i, -1) })),
      };
      resultLabel = `Result · ${kv.length} entries`;
    } else {
      result = { kind: 'stack', nodes: items.map((v, i) => node(v, i, items.length)) };
      resultLabel = `Result · ${items.length}`;
    }
  } else if (
    isObject(value) &&
    !identity.has(value) &&
    Object.getPrototypeOf(value) === Object.prototype
  ) {
    // A plain object built by the operator (toRecord): draw it like a Map.
    const entries = Object.entries(value);
    result = {
      kind: 'entries',
      entries: entries.map(([k, v], i) => ({ key: show(k), node: node(v, i, -1) })),
    };
    resultLabel = `Result · object of ${entries.length}`;
  } else {
    const known = isObject(value) ? identity.get(value) : undefined;
    const type = value === undefined ? 'T | undefined' : known ? 'T' : typeof value;
    result = {
      kind: 'scalar',
      type: `Signal<${type}>`,
      value: typeof value === 'string' ? `'${value}'` : show(value),
      node: known ? node(value, 0, -1) : undefined,
    };
    resultLabel = 'Result';
  }

  // Fade the source items the result does not use (only when the result uses some of that source).
  const referenced = new Set<string>();
  const visit = (n: { from: readonly string[] }) => n.from.forEach((id) => referenced.add(id));
  forEachResultNode(result, visit);
  const matched = spec.matched as ((item: unknown) => boolean) | undefined;
  const finalSources = sources.map((s) => {
    const anyUsed = s.nodes.some((n) => referenced.has(n.id));
    return {
      ...s,
      nodes: s.nodes.map((n, i) => {
        const v = samples[s.name][i];
        const dropped =
          result.kind === 'scalar' && matched && s === sources[0]
            ? !matched(v)
            : anyUsed && !referenced.has(n.id);
        return dropped ? { ...n, dropped } : n;
      }),
    };
  });

  return {
    code: spec.code,
    sources: finalSources,
    result,
    resultLabel,
    text: `${finalSources.map((s) => `${s.name}: [${s.nodes.map((n) => n.label).join(', ')}]`).join('; ')} → ${spec.code} → ${resultText(result)}`,
  };
}

function forEachResultNode(result: Result, fn: (n: { from: readonly string[] }) => void): void {
  switch (result.kind) {
    case 'stack':
      result.nodes.forEach(fn);
      break;
    case 'groups':
      result.groups.forEach((g) => {
        fn(g);
        g.nodes.forEach(fn);
      });
      break;
    case 'pairs':
      result.pairs.forEach((p) => {
        fn(p.left);
        fn(p.right);
      });
      break;
    case 'entries':
      result.entries.forEach((e) => fn(e.node));
      break;
    case 'scalar':
      if (result.node) fn(result.node);
      break;
  }
}

function resultText(result: Result): string {
  switch (result.kind) {
    case 'stack':
      return `[${result.nodes.map((n) => n.label).join(', ')}]`;
    case 'groups':
      return result.groups
        .map((g) => `${g.key}: [${g.nodes.map((n) => n.label).join(', ')}]`)
        .join('; ');
    case 'pairs':
      return result.pairs.map((p) => `[${p.left.label}, ${p.right.label}]`).join(', ');
    case 'entries':
      return result.entries.map((e) => `${e.key} → ${e.node.label}`).join(', ');
    case 'scalar':
      return result.node ? result.node.label : result.value;
  }
}

/** Every result node id with the source ids it came from, for drawing wires. */
export function wiresOf(model: DiagramModel): { from: string; to: string }[] {
  const wires: { from: string; to: string }[] = [];
  const add = (n: { id: string; from: readonly string[] }) =>
    n.from.forEach((f) => wires.push({ from: f, to: n.id }));
  forEachResultNode(model.result, add as (n: { from: readonly string[] }) => void);
  return wires;
}
