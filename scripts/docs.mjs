// Generates documentation from the operators' JSDoc, the single source of truth.
//
//   node scripts/docs.mjs           write the generated files
//   node scripts/docs.mjs --check   fail if a tag is missing or a generated file is out of date
//
// Every exported operator in projects/linq-to-signal/src/lib/operators must have:
//   a description, `@category`, `@linq` (the .NET name or names), at least one `@example`,
//   and one `@linqDiff` per difference from .NET (none means "behaves like .NET").
// `thenBy` / `thenByDescending` exist only on `OrderedQuery`, so their JSDoc lives in core/from.ts.
//
// Outputs:
//   docs/LINQ-DIFFERENCES.md     scripts/docs/linq-differences.md + every `@linqDiff`
//   core/from.ts                 the JSDoc of each `Query` member, copied from its operator,
//                                with the examples rewritten from `pipe(...)` to `from(...)` form
//   dist/docs/operators.json     everything the docs site needs (write mode only)
//
// `from` and `querySignal` (the Sources category) carry the same tags. They have no pipeable
// form and no `Query` member, so their examples and signatures are listed as the fluent ones.

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import * as prettier from 'prettier';
import ts from 'typescript';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lib = path.join(root, 'projects/linq-to-signal/src/lib');
const operatorsDir = path.join(lib, 'operators');
const fromFile = path.join(lib, 'core/from.ts');
const templateFile = path.join(root, 'scripts/docs/linq-differences.md');
const differencesFile = path.join(root, 'docs/LINQ-DIFFERENCES.md');
const jsonFile = path.join(root, 'dist/docs/operators.json');

const CATEGORIES = [
  'Sources',
  'Filtering',
  'Projection',
  'Partitioning',
  'Ordering',
  'Sets',
  'Quantifiers',
  'Equality',
  'Elements',
  'Aggregation',
  'Grouping',
  'Joins',
  'Concatenation',
  'Conversion',
];

/** Functions that start a query, documented like operators, under the Sources category. */
const SOURCES = [
  ['from', path.join(lib, 'core/from.ts')],
  ['querySignal', path.join(lib, 'core/query-signal.ts')],
];

/** Fluent-only operators are listed right after this one. */
const FLUENT_ONLY_AFTER = 'orderByDescending';

const check = process.argv.includes('--check');
const errors = [];

// --- reading ------------------------------------------------------------------------------

function parse(file) {
  return ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
}

const rel = (file) => path.relative(root, file);

/** Joins wrapped lines of a tag or description paragraph, keeping paragraph and list breaks. */
function unwrap(text) {
  return text
    .split(/\n{2,}/)
    .map((para) =>
      para
        .replace(/\n(?!\s*[-*] )/g, ' ')
        .replace(/[ \t]+/g, ' ')
        .trim(),
    )
    .join('\n\n');
}

/** Reads the JSDoc right before `node` into description and tags. */
function readDoc(node, sf, name, where) {
  const doc = ts.getJSDocCommentsAndTags(node).filter(ts.isJSDoc).at(-1);
  if (!doc) {
    errors.push(`${where}: \`${name}\` has no JSDoc`);
    return undefined;
  }
  const tags = {};
  for (const tag of doc.tags ?? []) {
    (tags[tag.tagName.text] ??= []).push(ts.getTextOfJSDocComment(tag.comment) ?? '');
  }
  const entry = {
    name,
    description: unwrap(ts.getTextOfJSDocComment(doc.comment) ?? ''),
    category: tags.category?.[0]?.trim(),
    linq: (tags.linq?.[0] ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    differences: (tags.linqDiff ?? []).map(unwrap),
    examples: (tags.example ?? []).map((e) => e.replace(/^\n+|\s+$/g, '')),
    source: rel(sf.fileName),
    raw: sf.text.slice(doc.getStart(sf), doc.end),
  };
  if (!entry.description) errors.push(`${where}: \`${name}\` has no description`);
  if (!entry.category) errors.push(`${where}: \`${name}\` has no @category`);
  else if (!CATEGORIES.includes(entry.category)) {
    errors.push(`${where}: \`${name}\` has unknown @category "${entry.category}"`);
  }
  if (!entry.linq.length) errors.push(`${where}: \`${name}\` has no @linq`);
  if (!entry.examples.length) errors.push(`${where}: \`${name}\` has no @example`);
  return entry;
}

/** The declaration text without JSDoc and body: `function where<T>(...): ArrayOperator<T>`. */
function signature(node, sf) {
  const end = node.body ? node.body.getStart(sf) : node.end;
  return sf.text
    .slice(node.getStart(sf), end)
    .replace(/^export\s+/, '')
    .replace(/[;\s]+$/, '');
}

function readOperators() {
  const index = parse(path.join(operatorsDir, 'index.ts'));
  const operators = [];
  for (const stmt of index.statements) {
    if (!ts.isExportDeclaration(stmt) || !stmt.moduleSpecifier) continue;
    const file = path.join(operatorsDir, `${stmt.moduleSpecifier.text}.ts`);
    const sf = parse(file);
    const byName = new Map();
    for (const node of sf.statements) {
      const exported = node.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
      if (!exported || !ts.isFunctionDeclaration(node) || !node.name) continue;
      const decls = byName.get(node.name.text) ?? [];
      decls.push(node);
      byName.set(node.name.text, decls);
    }
    for (const [name, decls] of byName) {
      const entry = readDoc(decls[0], sf, name, rel(file));
      if (!entry) continue;
      const overloads = decls.filter((d) => !d.body);
      entry.signatures = (overloads.length ? overloads : decls).map((d) => signature(d, sf));
      entry.fluentOnly = false;
      operators.push(entry);
    }
  }
  return operators;
}

/** `from` and `querySignal`: one entry each, shaped like a fluent-only operator. */
function readSources() {
  return SOURCES.flatMap(([name, file]) => {
    const sf = parse(file);
    const decls = sf.statements.filter(
      (node) => ts.isFunctionDeclaration(node) && node.name?.text === name,
    );
    const entry = decls.length ? readDoc(decls[0], sf, name, rel(file)) : undefined;
    if (!decls.length) errors.push(`${rel(file)}: no function \`${name}\``);
    if (!entry) return [];
    if (entry.category !== 'Sources')
      errors.push(`${rel(file)}: \`${name}\` must be @category Sources`);
    const overloads = decls.filter((d) => !d.body);
    return [
      {
        ...entry,
        signatures: [],
        examples: [],
        fluent: (overloads.length ? overloads : decls).map((d) => signature(d, sf)),
        fluentExamples: entry.examples,
        fluentOnly: false,
      },
    ];
  });
}

/** `Query` / `OrderedQuery` members, grouped by name, in declaration order. */
function readMembers(sf) {
  const members = new Map();
  for (const node of sf.statements) {
    if (!ts.isInterfaceDeclaration(node)) continue;
    if (node.name.text !== 'Query' && node.name.text !== 'OrderedQuery') continue;
    for (const m of node.members) {
      if (!ts.isMethodSignature(m) || !ts.isIdentifier(m.name)) continue;
      const list = members.get(m.name.text) ?? [];
      list.push(m);
      members.set(m.name.text, list);
    }
  }
  return members;
}

// --- pipe(...) -> from(...) ----------------------------------------------------------------

/** Rewrites `pipe(src, a(x), b(y))` to `from(src).a(x).b(y)`; `undefined` if it cannot. */
function toFluent(code, methods) {
  const sf = ts.createSourceFile('example.ts', code, ts.ScriptTarget.Latest, true);
  const calls = [];
  let ok = true;
  const visit = (node) => {
    if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === 'pipe'
    ) {
      const [source, ...steps] = node.arguments;
      let out = `from(${source?.getText(sf) ?? ''})`;
      for (const step of steps) {
        const name =
          ts.isCallExpression(step) && ts.isIdentifier(step.expression) && step.expression.text;
        if (!name || !methods.has(name)) {
          ok = false;
          return;
        }
        out += `.${name}(${step.arguments.map((a) => a.getText(sf)).join(', ')})`;
      }
      calls.push({ start: node.getStart(sf), end: node.end, out });
      return;
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  if (!ok || !calls.length) return undefined;
  let result = code;
  for (const c of calls.reverse()) result = result.slice(0, c.start) + c.out + result.slice(c.end);
  return result;
}

/** The operator's JSDoc for a `Query` member: no `@category`, examples in fluent form. */
function memberDoc(op, methods, indent) {
  const body = op.raw
    .replace(/^\/\*\*\s*\n?/, '')
    .replace(/\s*\*\/$/, '')
    .split('\n')
    .map((l) => l.replace(/^\s*\* ?/, ''));
  const out = [];
  let section = 'description';
  let example = [];
  const flush = () => {
    if (!example.length) return;
    const code = example.join('\n');
    const fluent = toFluent(code, methods);
    if (fluent === undefined)
      errors.push(`${op.source}: cannot rewrite the \`${op.name}\` example to from(...)`);
    (op.fluentExamples ??= []).push(fluent ?? code);
    out.push(...(fluent ?? code).split('\n'));
    example = [];
  };
  for (const line of body) {
    const tag = /^@(\w+)/.exec(line)?.[1];
    if (tag) {
      flush();
      section = tag;
      if (tag === 'category') continue;
      out.push(line);
      continue;
    }
    if (section === 'category') continue;
    if (section === 'example') example.push(line);
    else out.push(line);
  }
  flush();
  while (out.at(-1) === '') out.pop();
  // Drop the blank line the removed @category left behind.
  const lines = out.filter((l, i) => !(l === '' && out[i - 1] === ''));
  return [
    '/**',
    ...lines.map((l) => (l ? `${indent} * ${l}` : `${indent} *`)),
    `${indent} */`,
  ].join('\n');
}

// --- generating ----------------------------------------------------------------------------

async function format(text, file) {
  const options = (await prettier.resolveConfig(file)) ?? {};
  return prettier.format(text, { ...options, filepath: file });
}

function syncFrom(operators) {
  const sf = parse(fromFile);
  const members = readMembers(sf);
  const methods = new Set(members.keys());
  const byName = new Map(operators.map((o) => [o.name, o]));
  const edits = [];
  const fluentOnly = [];
  for (const [name, decls] of members) {
    const first = decls[0];
    const op = byName.get(name);
    if (!op) {
      // No operator behind it: the member's own JSDoc is the source.
      const entry = readDoc(first, sf, name, rel(fromFile));
      if (entry) {
        entry.signatures = decls.map((d) => d.getText(sf));
        entry.fluent = entry.signatures;
        entry.fluentOnly = true;
        entry.fluentExamples = entry.examples;
        fluentOnly.push(entry);
      }
      continue;
    }
    op.fluent = decls.map((d) => d.getText(sf));
    const doc = ts.getJSDocCommentsAndTags(first).filter(ts.isJSDoc).at(-1);
    const start = doc ? doc.getStart(sf) : first.getStart(sf);
    const lineStart = sf.text.lastIndexOf('\n', first.getStart(sf)) + 1;
    const indent = sf.text.slice(lineStart, first.getStart(sf));
    const text = memberDoc(op, methods, indent);
    edits.push({ start, end: first.getStart(sf), text: `${text}\n${indent}` });
  }
  let out = sf.text;
  for (const e of edits.sort((a, b) => b.start - a.start)) {
    out = out.slice(0, e.start) + e.text + out.slice(e.end);
  }
  return { text: out, fluentOnly };
}

function differences(operators) {
  const lines = [];
  // Sources differ in ways the "Everywhere" table of the template already describes.
  for (const category of CATEGORIES.filter((c) => c !== 'Sources')) {
    const groups = [];
    for (const op of operators.filter((o) => o.category === category && o.differences.length)) {
      const key = op.differences.join('\n');
      const group = groups.find((g) => g.key === key);
      if (group) group.ops.push(op);
      else groups.push({ key, ops: [op] });
    }
    if (!groups.length) continue;
    lines.push(`## ${category}`, '');
    for (const { ops } of groups) {
      const names = ops.map((o) => `\`${o.name}\``).join(', ');
      const [only] = ops;
      const pascal = only.name[0].toUpperCase() + only.name.slice(1);
      const linq =
        ops.length === 1 && only.linq.join(', ') !== pascal
          ? ` (LINQ ${only.linq.map((l) => `\`${l}\``).join(' + ')})`
          : '';
      lines.push(`### ${names}${linq}`, '');
      for (const d of ops[0].differences) lines.push(`- ${d.replace(/\n\n/g, ' ')}`);
      lines.push('');
    }
  }
  const template = fs.readFileSync(templateFile, 'utf8');
  if (!template.includes('<!-- operators -->'))
    errors.push(`${rel(templateFile)}: no <!-- operators --> marker`);
  return template.replace('<!-- operators -->\n', lines.join('\n'));
}

// --- main ----------------------------------------------------------------------------------

const operators = readOperators();
const { text: fromText, fluentOnly } = syncFrom(operators);
const at = operators.findIndex((o) => o.name === FLUENT_ONLY_AFTER);
operators.splice(at + 1, 0, ...fluentOnly);
operators.unshift(...readSources());

const outputs = [
  [fromFile, await format(fromText, fromFile)],
  [differencesFile, await format(differences(operators), differencesFile)],
];

if (errors.length) {
  console.error(errors.map((e) => `error: ${e}`).join('\n'));
  process.exit(1);
}

const stale = outputs.filter(
  ([file, text]) => !fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text,
);
if (check) {
  if (stale.length) {
    console.error(
      `Out of date: ${stale.map(([f]) => rel(f)).join(', ')}. Run \`npm run docs\` and commit the result.`,
    );
    process.exit(1);
  }
  console.log(
    `docs: ${operators.length - SOURCES.length} operators and ${SOURCES.length} sources documented, generated files up to date.`,
  );
} else {
  for (const [file, text] of stale) fs.writeFileSync(file, text);
  const json = operators.map(({ raw: _raw, ...o }) => ({
    ...o,
    fluent: o.fluent ?? [],
    fluentExamples: o.fluentExamples ?? [],
  }));
  fs.mkdirSync(path.dirname(jsonFile), { recursive: true });
  fs.writeFileSync(
    jsonFile,
    `${JSON.stringify({ categories: CATEGORIES, operators: json }, null, 2)}\n`,
  );
  const changed = stale.map(([f]) => rel(f));
  console.log(
    `docs: ${operators.length - SOURCES.length} operators and ${SOURCES.length} sources; ${changed.length ? `updated ${changed.join(', ')}` : 'no changes'}; wrote ${rel(jsonFile)}.`,
  );
}
