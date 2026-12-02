import type { Plain, RunResult } from './engine';

/** The source, other and the chain are all code, evaluated in the worker. */
export type Request =
  | {
      readonly id: number;
      readonly kind: 'run';
      readonly source: string;
      readonly other: string;
      readonly code: string;
    }
  | { readonly id: number; readonly kind: 'change' };

export interface Response {
  readonly id: number;
  readonly run?: RunResult;
  readonly source?: Plain;
  readonly sourceError?: string;
  readonly otherError?: string;
}
