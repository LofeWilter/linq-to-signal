import * as lib from 'linq-to-signal';
import { describe, expect, it } from 'vitest';
import { buildModel, wiresOf } from './model';
import { diagrams } from './specs';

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
const operators = [
  ...Object.keys(lib).filter((k) => !NOT_OPERATORS.has(k)),
  'thenBy',
  'thenByDescending',
];

describe('operator diagrams', () => {
  it('has a diagram for every operator, and no extra ones', () => {
    expect(Object.keys(diagrams).sort()).toEqual([...operators].sort());
  });

  for (const [name, spec] of Object.entries(diagrams)) {
    it(`${name}: runs its code and draws a result`, () => {
      const model = buildModel(spec);
      expect(model.sources.length).toBeGreaterThan(0);
      expect(model.sources.every((s) => s.nodes.length > 0)).toBe(true);
      expect(model.text).toContain('→');
      const ids = new Set(model.sources.flatMap((s) => s.nodes.map((n) => n.id)));
      expect(wiresOf(model).every((w) => ids.has(w.from))).toBe(true);
    });
  }

  it('wires where() by identity and fades what it drops', () => {
    const model = buildModel(diagrams['where']!);
    expect(model.result.kind).toBe('stack');
    expect(wiresOf(model).map((w) => w.from)).toEqual(['people:0', 'people:2', 'people:4']);
    expect(model.sources[0]!.nodes.filter((n) => n.dropped).map((n) => n.label)).toEqual([
      'Ben',
      'Dan',
    ]);
  });

  it('draws groupBy as groups and count as a scalar with its matches', () => {
    const groups = buildModel(diagrams['groupBy']!);
    expect(groups.result.kind === 'groups' && groups.result.groups.map((g) => g.key)).toEqual([
      'Design',
      'Web',
      'Data',
    ]);
    const count = buildModel(diagrams['count']!);
    expect(count.result.kind === 'scalar' && count.result.value).toBe('2');
    expect(count.sources[0]!.nodes.filter((n) => !n.dropped).map((n) => n.label)).toEqual([
      'Ben',
      'Dan',
    ]);
  });
});
