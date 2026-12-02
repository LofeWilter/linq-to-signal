/*
 * Public API surface of linq-to-signal.
 * Anything not exported here is internal.
 */

export type * from './lib/core/types';
export { shallowArrayEqual } from './lib/core/equality';
export { defaultCompare, asc, desc } from './lib/core/comparer';
export { createArrayOperator, createScalarOperator, unwrap } from './lib/core/create-operator';
export type { ArrayOperatorOptions, ScalarOperatorOptions } from './lib/core/create-operator';
export { pipe } from './lib/core/pipe';
export { from } from './lib/core/from';
export type { Query, OrderedQuery } from './lib/core/from';
export { querySignal } from './lib/core/query-signal';
export type { WritableQuery, QuerySignalOptions } from './lib/core/query-signal';

export * from './lib/operators';
