import type { Person } from './data';
import type { DiagramSpec } from './model';

/**
 * One diagram per operator. `code` runs against the real library (see model.ts), with the
 * sample data from data.ts in scope. scripts/site-content.mjs reads the `code` strings from this
 * file to highlight them, and fails the build when an operator has no entry.
 */
export const diagrams: Readonly<Record<string, DiagramSpec>> = {
  // Filtering
  where: { code: 'from(people).where((p) => p.age >= 30)', field: 'age' },

  // Projection
  select: { code: 'from(people).select((p) => p.name)', field: 'name' },
  selectMany: {
    code: 'from(people).selectMany((p) => p.langs)',
    field: 'langs',
    sourceOf: [0, 1, 1, 2, 3, 4, 4],
  },
  zip: { code: 'from(people).zip(scores)', sources: ['people', 'scores'], pairs: true },

  // Partitioning
  take: { code: 'from(people).take(3)' },
  skip: { code: 'from(people).skip(2)' },
  takeLast: { code: 'from(people).takeLast(2)' },
  skipLast: { code: 'from(people).skipLast(2)' },
  takeWhile: { code: 'from(people).takeWhile((p) => p.age < 40)', field: 'age' },
  skipWhile: { code: 'from(people).skipWhile((p) => p.age < 40)', field: 'age' },
  chunk: { code: 'from(people).chunk(2)' },

  // Ordering
  orderBy: { code: 'from(people).orderBy((p) => p.age)', field: 'age' },
  orderByDescending: { code: 'from(people).orderByDescending((p) => p.age)', field: 'age' },
  thenBy: { code: 'from(people).orderBy((p) => p.team).thenBy((p) => p.age)', field: 'team' },
  thenByDescending: {
    code: 'from(people).orderBy((p) => p.team).thenByDescending((p) => p.age)',
    field: 'team',
  },
  sortBy: { code: 'pipe(people, sortBy(asc((p) => p.team), desc((p) => p.age)))', field: 'team' },
  reverse: { code: 'from(people).reverse()' },

  // Sets
  distinct: { code: 'from(teamNames).distinct()' },
  distinctBy: { code: 'from(people).distinctBy((p) => p.team)', field: 'team' },
  union: { code: 'from(people).union(others)', sources: ['people', 'others'] },
  intersect: { code: 'from(people).intersect(others)', sources: ['people', 'others'] },
  except: { code: 'from(people).except(others)', sources: ['people', 'others'] },
  unionBy: {
    code: 'from(people).unionBy(newcomers, (p) => p.team)',
    sources: ['people', 'newcomers'],
    field: 'team',
  },
  intersectBy: {
    code: 'from(people).intersectBy(keys, (p) => p.team)',
    sources: ['people', 'keys'],
    field: 'team',
  },
  exceptBy: {
    code: 'from(people).exceptBy(hidden, (p) => p.team)',
    sources: ['people', 'hidden'],
    field: 'team',
  },

  // Quantifiers
  any: {
    code: 'from(people).any((p) => p.age > 40)',
    field: 'age',
    matched: (p: Person) => p.age > 40,
  },
  all: {
    code: 'from(people).all((p) => p.age >= 18)',
    field: 'age',
    matched: (p: Person) => p.age >= 18,
  },
  contains: { code: 'from(people).contains(ben)', matched: (p: Person) => p.name === 'Ben' },

  // Equality
  sequenceEqual: { code: 'from(draft).sequenceEqual(saved)', sources: ['draft', 'saved'] },

  // Elements
  firstOrDefault: { code: "from(people).firstOrDefault((p) => p.team === 'Web')", field: 'team' },
  lastOrDefault: { code: "from(people).lastOrDefault((p) => p.team === 'Web')", field: 'team' },
  elementAtOrDefault: { code: 'from(people).elementAtOrDefault(2)' },
  singleOrDefault: {
    code: "from(people).singleOrDefault((p) => p.team === 'Data')",
    field: 'team',
  },

  // Aggregation
  count: {
    code: "from(people).count((p) => p.team === 'Web')",
    field: 'team',
    matched: (p: Person) => p.team === 'Web',
  },
  sum: { code: 'from(people).sum((p) => p.age)', field: 'age' },
  min: { code: 'from(people).min((p) => p.age)', field: 'age' },
  max: { code: 'from(people).max((p) => p.age)', field: 'age' },
  average: { code: 'from(people).average((p) => p.age)', field: 'age' },
  minBy: { code: 'from(people).minBy((p) => p.age)', field: 'age' },
  maxBy: { code: 'from(people).maxBy((p) => p.age)', field: 'age' },
  aggregate: {
    code: "from(people).aggregate('', (initials, p) => initials + p.name[0])",
    field: 'name',
  },

  // Grouping
  groupBy: { code: 'from(people).groupBy((p) => p.team)', field: 'team' },
  countBy: { code: 'from(people).countBy((p) => p.team)', field: 'team' },
  aggregateBy: {
    code: 'from(people).aggregateBy((p) => p.team, () => 0, (sum, p) => sum + p.age)',
    field: 'team',
  },

  // Joins
  join: {
    code: 'from(people).join(teams, (p) => p.team, (t) => t.name, (p, t) => [p, t])',
    sources: ['people', 'teams'],
    field: 'team',
    pairs: true,
  },
  groupJoin: {
    code: 'from(teams).groupJoin(people, (t) => t.name, (p) => p.team, (t, members) => ({ t, members }))',
    sources: ['teams', 'people'],
    field: 'team',
    groupOf: (v) => {
      const { t, members } = v as { t: { name: string }; members: readonly unknown[] };
      return { key: t.name, items: members, of: t };
    },
  },
  leftJoin: {
    code: 'from(people).leftJoin(teams, (p) => p.team, (t) => t.name, (p, t) => [p, t])',
    sources: ['people', 'teams'],
    field: 'team',
    pairs: true,
  },
  rightJoin: {
    code: 'from(people).rightJoin(teams, (p) => p.team, (t) => t.name, (p, t) => [p, t])',
    sources: ['people', 'teams'],
    field: 'team',
    pairs: true,
  },

  // Concatenation
  concat: { code: 'from(people).concat(newcomers)', sources: ['people', 'newcomers'] },
  append: { code: 'from(people).append(fay)' },
  prepend: { code: 'from(people).prepend(fay)' },

  // Conversion
  toMap: { code: 'from(people).toMap((p) => p.name)', field: 'name' },
  toRecord: { code: 'from(people).toRecord((p) => p.name)', field: 'name' },
  toLookup: { code: 'from(people).toLookup((p) => p.team)', field: 'team' },
  toSet: { code: 'from(people).toSet((p) => p.team)', field: 'team' },
};
