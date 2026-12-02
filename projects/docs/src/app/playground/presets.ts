/** What the playground's `source` is. */
export type Shape = 'array' | 'set' | 'map' | 'object';

export const SHAPES: readonly { readonly shape: Shape; readonly label: string }[] = [
  { shape: 'array', label: 'Array' },
  { shape: 'set', label: 'Set' },
  { shape: 'map', label: 'Map' },
  { shape: 'object', label: 'Object' },
];

/** Maps and objects have a key per item. */
export const keyed = (shape: Shape) => shape === 'map' || shape === 'object';

/** One item of the source, as code. `key` is used by maps and objects. */
export interface Item {
  readonly key?: string;
  readonly code: string;
}

/**
 * How the operator templates (written for People) read for this data: `p.age` becomes
 * `number`, `p.name` becomes `text`, `p.team` becomes `group`, and `p` becomes `item`.
 */
export interface Vars {
  readonly item: string;
  readonly number: string;
  readonly text: string;
  readonly group: string;
}

export interface Preset {
  readonly name: string;
  readonly shape: Shape;
  readonly entries: readonly Item[];
  /** What + adds next, in order. */
  readonly pool: readonly Item[];
  readonly other: string;
  readonly code: string;
  readonly vars: Vars;
}

export const MAX_ENTRIES = 7;

const values = (...codes: string[]): Item[] => codes.map((code) => ({ code }));
const pairs = (...items: [string, string][]): Item[] => items.map(([key, code]) => ({ key, code }));

export const PRESETS: readonly Preset[] = [
  {
    name: 'People',
    shape: 'array',
    entries: values(
      "{ name: 'Ann', age: 34, team: 'Design' }",
      "{ name: 'Ben', age: 27, team: 'Web' }",
      "{ name: 'Chloe', age: 41, team: 'Data' }",
    ),
    pool: values(
      "{ name: 'Dan', age: 29, team: 'Web' }",
      "{ name: 'Eve', age: 36, team: 'Design' }",
      "{ name: 'Fay', age: 31, team: 'Data' }",
      "{ name: 'Gus', age: 45, team: 'Ops' }",
    ),
    other: "[{ name: 'Design', floor: 2 }, { name: 'Web', floor: 3 }]",
    code: `from(source)
  .where((p) => p.age >= 30)
  .orderBy((p) => p.name)
  .select((p) => p.name)`,
    vars: { item: 'p', number: 'p.age', text: 'p.name', group: 'p.team' },
  },
  {
    name: 'Numbers',
    shape: 'array',
    entries: values('3', '1', '2'),
    pool: values('5', '4', '2', '6'),
    other: '[2, 4]',
    code: `from(source)
  .where((n) => n > 1)
  .orderBy((n) => n)
  .sum()`,
    vars: { item: 'n', number: 'n', text: 'String(n)', group: 'n % 2' },
  },
  {
    name: 'Words',
    shape: 'array',
    entries: values("'pear'", "'apple'", "'fig'"),
    pool: values("'kiwi'", "'banana'", "'plum'", "'cherry'"),
    other: "['fig', 'kiwi']",
    code: `from(source)
  .orderBy((w) => w.length)
  .select((w) => w.toUpperCase())`,
    vars: { item: 'w', number: 'w.length', text: 'w', group: 'w.length' },
  },
  {
    name: 'Tags',
    shape: 'set',
    entries: values("'signals'", "'angular'", "'linq'"),
    pool: values("'rxjs'", "'dotnet'", "'typescript'", "'web'"),
    other: "['linq', 'web']",
    code: `from(source)
  .orderBy((t) => t)
  .select((t) => '#' + t)`,
    vars: { item: 't', number: 't.length', text: 't', group: 't[0]' },
  },
  {
    name: 'Stock',
    shape: 'map',
    entries: pairs(['101', '4'], ['102', '0'], ['103', '9']),
    pool: pairs(['104', '0'], ['105', '12'], ['106', '3'], ['107', '0']),
    other: '[101, 103]',
    code: `from(source)
  .where((e) => e.value === 0)
  .select((e) => e.key)`,
    vars: { item: 'e', number: 'e.value', text: 'String(e.key)', group: 'e.value > 0' },
  },
  {
    name: 'Prices',
    shape: 'object',
    entries: pairs(["'apple'", '3'], ["'pear'", '12'], ["'fig'", '7']),
    pool: pairs(["'plum'", '20'], ["'kiwi'", '5'], ["'banana'", '2'], ["'cherry'", '15']),
    other: "['apple', 'kiwi']",
    code: `from(source)
  .where((e) => e.value > 5)
  .orderBy((e) => e.value)
  .toRecord((e) => e.key, (e) => e.value)`,
    vars: { item: 'e', number: 'e.value', text: 'e.key', group: 'e.value > 10' },
  },
];

/** A bare `name:` for a quoted identifier or a number, else a computed `[key]:`. */
const objectKey = (key: string) => {
  const quoted = /^'([A-Za-z_$][\w$]*)'$/.exec(key.trim());
  if (quoted) return quoted[1];
  return /^\d+$/.test(key.trim()) ? key.trim() : `[${key}]`;
};

/** The source as code, for the worker and for "Copy code". */
export function sourceCode(shape: Shape, items: readonly Item[]): string {
  const list = items.map((i) => i.code).join(', ');
  switch (shape) {
    case 'array':
      return `[${list}]`;
    case 'set':
      return `new Set([${list}])`;
    case 'map':
      return `new Map([${items.map((i) => `[${i.key ?? 'undefined'}, ${i.code}]`).join(', ')}])`;
    case 'object':
      return `{ ${items.map((i) => `${objectKey(i.key ?? "''")}: ${i.code}`).join(', ')} }`;
  }
}

/** An operator's starting arguments, rewritten for this data. */
export function template(op: string, vars: Vars): string {
  return (TEMPLATES[op] ?? '')
    .replace(/\bp\.age\b/g, vars.number)
    .replace(/\bp\.name\b/g, vars.text)
    .replace(/\bp\.team\b/g, vars.group)
    .replace(/\bp\b/g, vars.item);
}

/** Arguments a newly picked operator starts with, written for People (see `template`). */
export const TEMPLATES: Readonly<Record<string, string>> = {
  where: '(p) => p.age >= 30',
  select: '(p) => p.name',
  selectMany: '(p) => [p.name, p.team]',
  zip: 'other',
  take: '2',
  skip: '1',
  takeLast: '2',
  skipLast: '1',
  takeWhile: '(p) => p.age < 40',
  skipWhile: '(p) => p.age < 40',
  chunk: '2',
  orderBy: '(p) => p.age',
  orderByDescending: '(p) => p.age',
  thenBy: '(p) => p.name',
  thenByDescending: '(p) => p.name',
  reverse: '',
  distinct: '',
  distinctBy: '(p) => p.team',
  union: 'other',
  intersect: 'other',
  except: 'other',
  unionBy: 'other, (x) => x.name',
  intersectBy: "signal(['Web', 'Data']), (p) => p.team",
  exceptBy: "signal(['Web']), (p) => p.team",
  any: '(p) => p.age > 40',
  all: '(p) => p.age >= 18',
  contains: 'source()[0]',
  sequenceEqual: 'other',
  firstOrDefault: "(p) => p.team === 'Web'",
  lastOrDefault: "(p) => p.team === 'Web'",
  elementAtOrDefault: '1',
  singleOrDefault: "(p) => p.team === 'Data'",
  count: '(p) => p.age > 30',
  sum: '(p) => p.age',
  min: '(p) => p.age',
  max: '(p) => p.age',
  average: '(p) => p.age',
  minBy: '(p) => p.age',
  maxBy: '(p) => p.age',
  aggregate: '0, (total, p) => total + p.age',
  groupBy: '(p) => p.team',
  countBy: '(p) => p.team',
  aggregateBy: '(p) => p.team, () => 0, (sum, p) => sum + p.age',
  join: 'other, (p) => p.team, (t) => t.name, (p, t) => `${p.name} @ ${t.floor}`',
  groupJoin: 'other, (p) => p.team, (t) => t.name, (p, teams) => `${p.name}: ${teams.length}`',
  leftJoin: 'other, (p) => p.team, (t) => t.name, (p, t) => [p.name, t?.floor]',
  rightJoin: 'other, (p) => p.team, (t) => t.name, (p, t) => [p?.name, t.name]',
  concat: 'other',
  append: "{ name: 'Dan', age: 29, team: 'Web' }",
  prepend: "{ name: 'Dan', age: 29, team: 'Web' }",
  toMap: '(p) => p.name',
  toRecord: '(p) => p.name',
  toLookup: '(p) => p.team',
  toSet: '(p) => p.team',
};
