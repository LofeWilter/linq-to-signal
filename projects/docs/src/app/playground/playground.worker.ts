/// <reference lib="webworker" />
import { Chain } from './engine';
import type { Request, Response } from './protocol';

// Runs the visitor's own code off the main thread, so a loop that never ends cannot freeze the
// page: the page terminates this worker when it does not answer in time.
let chain: Chain | undefined;

const message = (e: unknown) => (e instanceof Error ? `${e.name}: ${e.message}` : String(e));

function evaluate(code: string): unknown {
  return new Function(`"use strict"; return (${code}\n);`)();
}

function parse(code: string, shapes: 'array' | 'any'): unknown {
  const value = evaluate(code);
  if (Array.isArray(value)) return value;
  if (shapes === 'any') {
    const plain =
      value !== null &&
      typeof value === 'object' &&
      Object.getPrototypeOf(value) === Object.prototype;
    if (value instanceof Set || value instanceof Map || plain) return value;
    throw new TypeError('Must be an array, Set, Map or object, for example [1, 2, 3].');
  }
  throw new TypeError('Must be an array, for example [1, 2, 3].');
}

function tryParse(code: string, shapes: 'array' | 'any'): { value: unknown; error?: string } {
  try {
    return { value: parse(code, shapes) };
  } catch (e) {
    return { value: [], error: message(e) };
  }
}

addEventListener('message', ({ data }: MessageEvent<Request>) => {
  if (data.kind === 'run') {
    const source = tryParse(data.source, 'any');
    const other = tryParse(data.other, 'array');
    if (source.error) {
      chain = undefined;
      postMessage({
        id: data.id,
        sourceError: source.error,
        otherError: other.error,
      } satisfies Response);
      return;
    }
    chain = new Chain(source.value, other.value as unknown[], data.code);
    postMessage({
      id: data.id,
      run: chain.results(),
      source: chain.sourceValue(),
      otherError: other.error,
    } satisfies Response);
    return;
  }
  if (!chain) return;
  postMessage({ id: data.id, run: chain.change(), source: chain.sourceValue() } satisfies Response);
});
