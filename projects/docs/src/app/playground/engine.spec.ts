import { describe, expect, it } from 'vitest';
import { Chain, bump, bumpFirst, toPlain } from './engine';
import { PRESETS, sourceCode, template } from './presets';

const people = [
  { name: 'Ann', age: 34, team: 'Design' },
  { name: 'Ben', age: 27, team: 'Web' },
  { name: 'Chloe', age: 41, team: 'Data' },
];

const run = (code: string, other: unknown[] = []) => new Chain(people, other, code).results();
const labels = (code: string) => run(code).steps.map((s) => s.label);

describe('playground chain', () => {
  it('records every call of the chain with its arguments as written', () => {
    const result = run(`from(source)
      .where((p) => p.age >= 30) // adults
      .orderBy((p) => p.name)
      .select((p) => p.name)`);
    expect(result.error).toBeUndefined();
    expect(result.steps.map((s) => s.label)).toEqual([
      'from(source)',
      '.where((p) => p.age >= 30)',
      '.orderBy((p) => p.name)',
      '.select((p) => p.name)',
    ]);
    expect(result.steps.map((s) => s.ok && s.value)).toEqual([
      people,
      [people[0], people[2]],
      [people[0], people[2]],
      ['Ann', 'Chloe'],
    ]);
  });

  it('records a pipe() chain too', () => {
    expect(labels('pipe(source, where((p) => p.age > 30), count())')).toEqual([
      'pipe(source)',
      'where((p) => p.age > 30)',
      'count()',
    ]);
  });

  it('labels a nested chain argument by its calls, and can use other and signal()', () => {
    const result = run('from(source).concat(from(other).select((t) => t.name)).take(signal(4))', [
      { name: 'Web' },
    ]);
    expect(result.steps.map((s) => s.label)).toEqual([
      'from(source)',
      '.concat(from(other).select((t) => t.name))',
      '.take(signal(…))',
    ]);
    expect(result.steps.at(-1)).toMatchObject({ ok: true, value: [...people, 'Web'] });
  });

  it('explains an operator after a single value, keeping the steps before it', () => {
    const result = run('from(source).count().where((x) => x)');
    expect(result.steps.map((s) => s.label)).toEqual(['from(source)', '.count()']);
    expect(result.error).toContain('.count() returns one value');
  });

  it('explains thenBy without orderBy', () => {
    expect(run('from(source).where((p) => p.age > 1).thenBy((p) => p.age)').error).toContain(
      'only works right after .orderBy()',
    );
  });

  it('reports a syntax error, and a thrown error once', () => {
    expect(run('from(source).where((p) =>').error).toContain('SyntaxError');
    const steps = run('from(source).chunk(0).take(1)').steps;
    expect(steps[1]).toMatchObject({
      ok: false,
      cause: 'own',
      error: expect.stringContaining('RangeError'),
    });
    expect(steps[2]).toMatchObject({ ok: false, cause: 'earlier' });
  });

  it('accepts statements with a return', () => {
    expect(
      labels('const adults = from(source).where((p) => p.age > 30);\nreturn adults.count();'),
    ).toEqual(['from(source)', '.where((p) => p.age > 30)', '.count()']);
  });

  it('change() reports which steps produced a new result', () => {
    const chain = new Chain(
      people,
      [],
      'from(source).where((p) => p.age >= 30).select((p) => p.team).distinct()',
    );
    chain.results();
    // Ann's age 34 -> 35: `where` returns a new Ann object, but her team is the same.
    expect(chain.change().steps.map((s) => s.ok && s.changed)).toEqual([true, true, false, false]);
  });

  it('makes values safe to post', () => {
    expect(toPlain(new Map([['a', new Set([1])]]))).toEqual({
      $: 'map',
      entries: [['a', { $: 'set', values: [1] }]],
    });
    expect(toPlain([undefined, () => 1])).toEqual([
      { $: 'undefined' },
      { $: 'function', name: 'anonymous' },
    ]);
    expect(bump({ name: 'Ann', age: 34 })).toEqual({ name: 'Ann', age: 35 });
    expect(bump('pear')).toBe('pear!');
  });
});

describe('playground sources', () => {
  const evaluate = (code: string): unknown => new Function(`return (${code});`)();

  it('queries a Map, an object and a Set through from()', () => {
    const map = new Chain(
      new Map([
        ['a', 1],
        ['b', 5],
      ]),
      [],
      'from(source).where((e) => e.value > 2)',
    );
    expect(map.results().steps.at(-1)).toMatchObject({ ok: true, value: [{ key: 'b', value: 5 }] });
    const obj = new Chain({ apple: 3, pear: 12 }, [], 'from(source).select((e) => e.key)');
    expect(obj.results().steps.at(-1)).toMatchObject({ ok: true, value: ['apple', 'pear'] });
    const set = new Chain(new Set([3, 1]), [], 'from(source).orderBy((n) => n)');
    expect(set.results().steps.at(-1)).toMatchObject({ ok: true, value: [1, 3] });
  });

  it('explains that pipe() needs from() for a Map', () => {
    const result = new Chain(new Map([['a', 1]]), [], 'pipe(source, count())').results();
    expect(result.error).toContain('pipe(from(source), …)');
    const ok = new Chain(new Map([['a', 1]]), [], 'pipe(from(source), count())').results();
    expect(ok.steps.at(-1)).toMatchObject({ ok: true, value: 1 });
  });

  it('changes the first value of a Map or object', () => {
    expect(
      bumpFirst(
        new Map([
          ['a', 1],
          ['b', 2],
        ]),
      ),
    ).toEqual(
      new Map([
        ['a', 2],
        ['b', 2],
      ]),
    );
    expect(bumpFirst({ a: 1, b: 2 })).toEqual({ a: 2, b: 2 });
    expect(bumpFirst(new Set(['x', 'y']))).toEqual(new Set(['x!', 'y']));
    const chain = new Chain({ a: 1, b: 9 }, [], 'from(source).where((e) => e.value > 5)');
    chain.results();
    const steps = chain.change().steps;
    expect(steps.map((s) => s.ok && s.changed)).toEqual([true, false]);
  });

  it('builds runnable source code for every preset', () => {
    for (const preset of PRESETS) {
      const value = evaluate(sourceCode(preset.shape, preset.entries));
      const result = new Chain(value, evaluate(preset.other) as unknown[], preset.code).results();
      expect(result.error, preset.name).toBeUndefined();
      expect(
        result.steps.every((s) => s.ok),
        preset.name,
      ).toBe(true);
    }
  });

  it('writes object keys bare when it can', () => {
    expect(
      sourceCode('object', [
        { key: "'apple'", code: '3' },
        { key: "'a b'", code: '1' },
      ]),
    ).toBe("{ apple: 3, ['a b']: 1 }");
    expect(sourceCode('map', [{ key: '1', code: "'x'" }])).toBe("new Map([[1, 'x']])");
    expect(sourceCode('set', [{ code: '1' }])).toBe('new Set([1])');
  });

  it('rewrites operator templates for the data', () => {
    const prices = PRESETS.find((p) => p.name === 'Prices');
    expect(prices && template('where', prices.vars)).toBe('(e) => e.value >= 30');
    expect(prices && template('groupBy', prices.vars)).toBe('(e) => e.value > 10');
    const numbers = PRESETS.find((p) => p.name === 'Numbers');
    expect(numbers && template('aggregate', numbers.vars)).toBe('0, (total, n) => total + n');
  });

  it('records from() with a pick', () => {
    const page = { items: [1, 2, 3], total: 10 };
    const result = new Chain(
      page,
      [],
      'from(source, (p) => p.items).where((n) => n > 1)',
    ).results();
    expect(result.steps.map((s) => s.label)).toEqual([
      'from(source, (p) => p.items)',
      '.where((n) => n > 1)',
    ]);
    expect(result.steps.at(-1)).toMatchObject({ ok: true, value: [2, 3] });
  });
});
