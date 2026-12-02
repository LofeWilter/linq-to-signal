/**
 * Operator autocomplete for the playground editor. Pure functions, so they can be tested
 * without a browser: the component measures the caret and draws the list.
 */

export interface Suggestion {
  readonly name: string;
  readonly category: string;
  readonly summary: string;
  /** Parameter names of the longest overload, e.g. `key, compare?`. */
  readonly params: string;
  /** Has a `from()` method. */
  readonly fluent: boolean;
  /** Has a pipeable function. */
  readonly pipe: boolean;
}

export interface Completion {
  /** The typed word to replace: `[from, to)`. */
  readonly from: number;
  readonly to: number;
  readonly mode: 'fluent' | 'pipe';
  readonly items: readonly Suggestion[];
}

interface OperatorData {
  readonly name: string;
  readonly category: string;
  readonly summary: string;
  readonly fluentOnly: boolean;
  readonly fluentSignatures: readonly string[];
  readonly pipeSignatures: readonly string[];
}

const entities: Record<string, string> = {
  '&lt;': '<',
  '&gt;': '>',
  '&amp;': '&',
  '&quot;': '"',
  '&#39;': "'",
};
const plain = (html: string) =>
  html.replace(/<[^>]+>/g, '').replace(/&(?:lt|gt|amp|quot|#39);/g, (e) => entities[e] ?? e);

/** `take(count: ValueOrSignal<number>): Query<T>` → `count`. */
export function paramsOf(signature: string, name: string): string {
  let i = signature.indexOf(name) + name.length;
  if (signature[i] === '<') {
    for (let depth = 0; i < signature.length; i++) {
      if (signature[i] === '<') depth++;
      else if (signature[i] === '>' && signature[i - 1] !== '=' && --depth === 0) break;
    }
    i++;
  }
  if (signature[i] !== '(') return '';
  const params: string[] = [];
  let current = '';
  for (let depth = 0, j = i + 1; j < signature.length; j++) {
    const ch = signature[j];
    if (ch === '(' || ch === '[' || ch === '{' || ch === '<') depth++;
    else if (ch === ']' || ch === '}' || (ch === '>' && signature[j - 1] !== '=')) depth--;
    else if (ch === ')') {
      if (depth === 0) break;
      depth--;
    } else if (ch === ',' && depth === 0) {
      params.push(current);
      current = '';
      continue;
    }
    current += ch;
  }
  params.push(current);
  return params
    .map((p) => p.split(':')[0]?.trim() ?? '')
    .filter(Boolean)
    .join(', ');
}

export function buildSuggestions(operators: readonly OperatorData[]): Suggestion[] {
  return operators.map((op) => {
    const signatures = [...op.fluentSignatures, ...op.pipeSignatures].map(plain);
    const params = signatures
      .map((s) => paramsOf(s, op.name))
      .reduce((a, b) => (b.split(',').length > a.split(',').length || !a ? b : a), '');
    return {
      name: op.name,
      category: op.category,
      summary: op.summary,
      params,
      fluent: op.fluentSignatures.length > 0,
      pipe: !op.fluentOnly,
    };
  });
}

/** The name of the call whose argument list holds `index`, if any (`pipe(a, |` → `pipe`). */
function enclosingCall(text: string): string | undefined {
  const open: number[] = [];
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '(') open.push(i);
    else if (text[i] === ')') open.pop();
  }
  const at = open.at(-1);
  return at === undefined ? undefined : /(\w+)\s*$/.exec(text.slice(0, at))?.[1];
}

/**
 * What to suggest with the caret at `caret`, or `undefined` for nothing.
 * - fluent: right after `).` (an operator call or `from(source)`), even before a letter;
 * - pipe: a word typed as an argument of `pipe(...)`, or any position there when `force`.
 */
export function completionAt(
  text: string,
  caret: number,
  all: readonly Suggestion[],
  force = false,
): Completion | undefined {
  const before = text.slice(0, caret);
  const word = /\w*$/.exec(before)?.[0] ?? '';
  const from = caret - word.length;
  const to = caret + (/^\w*/.exec(text.slice(caret))?.[0].length ?? 0);
  const head = text.slice(0, from);

  let mode: Completion['mode'] | undefined;
  if (/\)\s*\.\s*$/.test(head)) mode = 'fluent';
  else if ((word || force) && /[(,]\s*$/.test(head) && enclosingCall(head) === 'pipe') {
    mode = 'pipe';
  }
  if (!mode) return undefined;

  const query = word.toLowerCase();
  const usable = all.filter((s) => (mode === 'fluent' ? s.fluent : s.pipe));
  const starts = usable.filter((s) => s.name.toLowerCase().startsWith(query));
  // One letter matches too much in the middle of names: only prefixes then.
  const contains =
    query.length < 2
      ? []
      : usable.filter((s) => !starts.includes(s) && s.name.toLowerCase().includes(query));
  const items = [...starts, ...contains];
  return items.length ? { from, to, mode, items } : undefined;
}

/**
 * The edit for picking `name`: the new text and the selection after it. Adds `(args)` and
 * selects the arguments, unless a `(` already follows the word.
 */
export function applyCompletion(
  text: string,
  completion: Pick<Completion, 'from' | 'to'>,
  name: string,
  args: string,
): { text: string; start: number; end: number } {
  const head = text.slice(0, completion.from) + name;
  const tail = text.slice(completion.to);
  if (tail.startsWith('(')) {
    return { text: head + tail, start: head.length + 1, end: head.length + 1 };
  }
  const start = head.length + 1;
  return { text: `${head}(${args})${tail}`, start, end: start + args.length };
}
