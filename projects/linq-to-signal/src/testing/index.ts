import { computed } from '@angular/core';
import type { Signal } from '@angular/core';

/**
 * Wraps `signal` in a downstream `computed` and counts how often it re-runs.
 * Use it to assert that a step does NOT notify downstream when its result is unchanged.
 */
export function trackRuns<T>(signal: Signal<T>): { read: () => T; readonly runs: number } {
  let runs = 0;
  const downstream = computed(() => {
    runs++;
    return signal();
  });
  return {
    read: () => downstream(),
    get runs() {
      return runs;
    },
  };
}
