// Measures what the library adds to a production bundle, and fails when it grows past a budget.
//
//   node scripts/size.mjs           print the table, fail if a budget is exceeded
//   node scripts/size.mjs --write   also update the tables in the docs and the README
//
// Needs the built package (`npm run build`). Bundles a few typical imports with esbuild, the
// minifier the Angular CLI uses, leaving `@angular/core` out because every app already ships it.

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import { build } from 'esbuild';
import * as prettier from 'prettier';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = path.join(root, 'dist/linq-to-signal/fesm2022/linq-to-signal.mjs');
const guideFile = path.join(root, 'projects/docs/content/guide/1-getting-started.md');
const readmeFile = path.join(root, 'projects/linq-to-signal/README.md');

/** Brotli budgets in bytes, with some headroom over today's sizes. */
const cases = [
  { label: 'Everything (`export *`)', code: `export * from 'lib';`, budget: 5 * 1024 },
  {
    label: '`from()` fluent API, any use',
    code: `import { from } from 'lib'; export const q = (s) => from(s).where((x) => x.a);`,
    budget: 4.5 * 1024,
  },
  {
    label: '`pipe()` with 8 common operators',
    code: `import { pipe, where, select, orderBy, groupBy, count, firstOrDefault, distinct, sum } from 'lib';
export const q = (s) => [pipe(s, where((x) => x.a), orderBy((x) => x.b), select((x) => x.c)), pipe(s, groupBy((x) => x.d)),
  pipe(s, count()), pipe(s, firstOrDefault()), pipe(s, distinct()), pipe(s, sum((x) => x.n))];`,
    budget: 2 * 1024,
  },
  {
    label: '`pipe()` with `where` + `select` + `take`',
    code: `import { pipe, where, select, take } from 'lib'; export const q = (s) => pipe(s, where((x) => x.a), select((x) => x.b), take(10));`,
    budget: 0.6 * 1024,
  },
];

if (!fs.existsSync(pkg)) {
  console.error('size: dist/linq-to-signal is missing. Run `npm run build` first.');
  process.exit(1);
}

const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
const rows = [];
let failed = false;
for (const c of cases) {
  const result = await build({
    stdin: { contents: c.code, resolveDir: root, loader: 'js' },
    alias: { lib: pkg },
    bundle: true,
    minify: true,
    format: 'esm',
    target: 'es2022',
    external: ['@angular/core'],
    write: false,
    logLevel: 'silent',
  });
  const code = Buffer.from(result.outputFiles[0].contents);
  const gzip = zlib.gzipSync(code, { level: 9 }).length;
  const brotli = zlib.brotliCompressSync(code, {
    params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 },
  }).length;
  if (brotli > c.budget) failed = true;
  rows.push({ ...c, minified: code.length, gzip, brotli });
}

const table = [
  '| What your app imports | Minified | gzip | brotli |',
  '| --- | --- | --- | --- |',
  ...rows.map((r) => `| ${r.label} | ${kb(r.minified)} | ${kb(r.gzip)} | **${kb(r.brotli)}** |`),
].join('\n');

console.log(table);
for (const r of rows) {
  if (r.brotli > r.budget) {
    console.error(`size: "${r.label}" is ${kb(r.brotli)} brotli, over its ${kb(r.budget)} budget.`);
  }
}

if (process.argv.includes('--write')) {
  const [everything] = rows;
  const replace = (file, start, end, text) => {
    const src = fs.readFileSync(file, 'utf8');
    const re = new RegExp(`(${start})[\\s\\S]*?(${end})`);
    if (!re.test(src)) throw new Error(`${path.relative(root, file)}: missing ${start} ... ${end}`);
    return prettier
      .resolveConfig(file)
      .then((options) =>
        prettier.format(src.replace(re, `$1\n${text}\n$2`), { ...options, filepath: file }),
      )
      .then((out) => fs.writeFileSync(file, out));
  };
  await replace(guideFile, '<!-- size:start -->', '<!-- size:end -->', table);
  await replace(
    readmeFile,
    '<!-- size:start -->',
    '<!-- size:end -->',
    `About ${kb(everything.brotli)} brotli for the whole library (${kb(everything.minified)} minified); the pipeable operators are tree-shakable.`,
  );
  console.log('size: updated the Getting started guide and the README.');
}

if (failed) process.exit(1);
