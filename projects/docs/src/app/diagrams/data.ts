import { signal } from '@angular/core';

/** Sample data every diagram draws from. Kept small so a diagram fits on a phone. */
export interface Person {
  readonly name: string;
  readonly age: number;
  readonly team: string;
  readonly langs: readonly string[];
}

export interface Team {
  readonly name: string;
  readonly floor: number;
}

const p = (name: string, age: number, team: string, langs: readonly string[]): Person => ({
  name,
  age,
  team,
  langs,
});

export const ann = p('Ann', 34, 'Design', ['TS']);
export const ben = p('Ben', 27, 'Web', ['TS', 'C#']);
export const chloe = p('Chloe', 41, 'Data', ['C#']);
export const dan = p('Dan', 29, 'Web', ['TS']);
export const eve = p('Eve', 36, 'Design', ['C#', 'TS']);
export const fay = p('Fay', 31, 'Data', ['TS']);
export const gus = p('Gus', 45, 'Ops', ['C#']);

/** Category colors (item-1 ... item-5) follow the team. */
export const TEAM_CATEGORY: Readonly<Record<string, number>> = {
  Design: 1,
  Web: 2,
  Data: 3,
  Ops: 4,
};

/**
 * Every name a diagram's code can use. Arrays are signals, as in an app; single elements
 * (`ben`, `fay`) are plain values.
 */
export const samples = {
  people: [ann, ben, chloe, dan, eve],
  others: [ben, fay, dan],
  newcomers: [fay, gus],
  teams: [
    { name: 'Design', floor: 2 },
    { name: 'Web', floor: 3 },
    { name: 'Ops', floor: 1 },
  ] as readonly Team[],
  teamNames: ['Design', 'Web', 'Data', 'Web', 'Design'],
  scores: [90, 75, 88],
  keys: ['Web', 'Data'],
  hidden: ['Web'],
  draft: [ann, ben, chloe],
  saved: [ann, ben, chloe],
} as const;

export type SampleName = keyof typeof samples;

export const singles = { ann, ben, chloe, fay, gus } as const;

export const sampleSignals = Object.fromEntries(
  Object.entries(samples).map(([k, v]) => [k, signal(v)]),
) as { readonly [K in SampleName]: ReturnType<typeof signal<(typeof samples)[K]>> };
