import { describe, expect, it } from 'vitest';
import { applyCompletion, buildSuggestions, completionAt, paramsOf } from './completion';

const sig = (text: string) => `<pre class="lts-code"><code>${text}</code></pre>`;
const all = buildSuggestions([
  {
    name: 'where',
    category: 'Filtering',
    summary: 'Keeps matches.',
    fluentOnly: false,
    fluentSignatures: [sig('where(predicate: Predicate&lt;T&gt;): Query&lt;T&gt;')],
    pipeSignatures: [],
  },
  {
    name: 'orderBy',
    category: 'Ordering',
    summary: 'Sorts.',
    fluentOnly: false,
    fluentSignatures: [
      sig('orderBy&lt;K&gt;(key: KeySelector&lt;T, K&gt;, compare?: Comparer&lt;K&gt;): Q'),
    ],
    pipeSignatures: [],
  },
  {
    name: 'thenBy',
    category: 'Ordering',
    summary: 'Then sorts.',
    fluentOnly: true,
    fluentSignatures: [sig('thenBy(key: KeySelector&lt;T, K&gt;): Q')],
    pipeSignatures: [],
  },
  {
    name: 'sortBy',
    category: 'Ordering',
    summary: 'Multi-key sort.',
    fluentOnly: false,
    fluentSignatures: [],
    pipeSignatures: [sig('sortBy&lt;T&gt;(...specs: SortSpec&lt;T&gt;[]): Op')],
  },
  {
    name: 'firstOrDefault',
    category: 'Elements',
    summary: 'First or undefined.',
    fluentOnly: false,
    fluentSignatures: [
      sig('firstOrDefault(predicate?: Predicate&lt;T&gt;): T'),
      sig('firstOrDefault(predicate: Predicate&lt;T&gt; | undefined, defaultValue: T): T'),
    ],
    pipeSignatures: [],
  },
]);
const names = (text: string, force = false) =>
  completionAt(text, text.length, all, force)?.items.map((s) => s.name);

describe('paramsOf', () => {
  it('skips generics, types with arrows and nested brackets', () => {
    expect(paramsOf('take(count: ValueOrSignal<number>): Q', 'take')).toBe('count');
    expect(
      paramsOf('aggregate<A>(seed: A, fn: (acc: A, item: T) => A): Signal<A>', 'aggregate'),
    ).toBe('seed, fn');
    expect(paramsOf('reverse(): Q', 'reverse')).toBe('');
  });

  it('keeps the longest overload', () => {
    expect(all.find((s) => s.name === 'firstOrDefault')?.params).toBe('predicate, defaultValue');
    expect(all.find((s) => s.name === 'sortBy')?.params).toBe('...specs');
  });
});

describe('completionAt', () => {
  it('suggests fluent operators right after a call and a dot', () => {
    expect(names('from(source).')).toEqual(['where', 'orderBy', 'thenBy', 'firstOrDefault']);
    expect(names('from(source)\n  .or')).toEqual(['orderBy', 'firstOrDefault']);
  });

  it('ranks prefix matches before other matches', () => {
    expect(names('from(source).by')).toEqual(['orderBy', 'thenBy']);
    expect(names('from(source).de')).toEqual(['orderBy', 'firstOrDefault']);
    // One letter only matches prefixes: firstOrDefault has an s, but no fluent name starts with one.
    expect(names('from(source).s')).toBeUndefined();
  });

  it('does not suggest after a property access', () => {
    expect(names('from(source).where((p) => p.')).toBeUndefined();
    expect(names('from(source).where((p) => p.ag')).toBeUndefined();
  });

  it('suggests pipeable operators as arguments of pipe()', () => {
    expect(names('pipe(source, s')).toEqual(['sortBy']);
    expect(names('pipe(source, where((p) => p.ok), o')).toEqual(['orderBy']);
    expect(names('pipe(source, ')).toBeUndefined();
    expect(names('pipe(source, ', true)).toEqual(['where', 'orderBy', 'sortBy', 'firstOrDefault']);
  });

  it('does not suggest inside an operator call', () => {
    expect(names('pipe(source, where(w')).toBeUndefined();
  });

  it('returns nothing when no name matches', () => {
    expect(names('from(source).zzz')).toBeUndefined();
  });

  it('replaces the whole word around the caret', () => {
    const text = 'from(source).whe\n';
    const c = completionAt(text, 15, all);
    expect(c && [c.from, c.to]).toEqual([13, 16]);
  });
});

describe('applyCompletion', () => {
  it('adds the arguments and selects them', () => {
    const edit = applyCompletion('from(source).wh', { from: 13, to: 15 }, 'where', '(p) => p');
    expect(edit.text).toBe('from(source).where((p) => p)');
    expect(edit.text.slice(edit.start, edit.end)).toBe('(p) => p');
  });

  it('keeps an existing argument list', () => {
    const edit = applyCompletion('from(source).wh(x)', { from: 13, to: 15 }, 'where', '(p) => p');
    expect(edit.text).toBe('from(source).where(x)');
    expect(edit.start).toBe(19);
  });
});
