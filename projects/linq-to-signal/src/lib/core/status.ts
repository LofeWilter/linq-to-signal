import { computed, isSignal } from '@angular/core';
import type { QueryStatus, ResourceLike } from './types';

let ready: QueryStatus | undefined;

/** The status of a source without resources: never loading, no error, has a value. */
export function readyStatus(): QueryStatus {
  return (ready ??= {
    isLoading: computed(() => false),
    error: computed(() => undefined),
    hasValue: computed(() => true),
  });
}

/** The status of a resource. */
export function resourceStatus(resource: ResourceLike<unknown>): QueryStatus {
  const { isLoading, error } = resource;
  return {
    isLoading: isLoading ?? readyStatus().isLoading,
    error: error ?? readyStatus().error,
    hasValue: computed(() => resource.hasValue()),
  };
}

/** The status a query or single value carries, or the ready status for any other signal. */
export function statusOf(value: unknown): QueryStatus {
  const s = value as Partial<QueryStatus> | null | undefined;
  return s && isSignal(s.isLoading) && isSignal(s.error) && isSignal(s.hasValue)
    ? { isLoading: s.isLoading, error: s.error, hasValue: s.hasValue }
    : readyStatus();
}

/** Loading while either is loading, the first error, a value when both have one. */
export function mergeStatus(a: QueryStatus, b: QueryStatus): QueryStatus {
  const r = readyStatus();
  if (b.isLoading === r.isLoading && b.error === r.error && b.hasValue === r.hasValue) return a;
  if (a.isLoading === r.isLoading && a.error === r.error && a.hasValue === r.hasValue) return b;
  return {
    isLoading: computed(() => a.isLoading() || b.isLoading()),
    error: computed(() => a.error() ?? b.error()),
    hasValue: computed(() => a.hasValue() && b.hasValue()),
  };
}
