// Builds the docs site's content at build time, so no markdown or highlighter ships to the browser.
//
//   node scripts/site-content.mjs
//
// Reads:  dist/docs/operators.json (written by scripts/docs.mjs), docs/LINQ-DIFFERENCES.md,
//         projects/docs/content/guide/*.md, projects/docs/src/styles/tokens.json
// Writes: projects/docs/src/generated/site-data.json, projects/docs/src/generated/tokens.css
//
// Internal links are written relative to the base href (`operators/where`, never `/operators/where`),
// so the site works at `/` and under a GitHub Pages project path.

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { Marked } from 'marked';
import ts from 'typescript';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const docsApp = path.join(root, 'projects/docs');
const outDir = path.join(docsApp, 'src/generated');

const { categories, operators } = JSON.parse(
  fs.readFileSync(path.join(root, 'dist/docs/operators.json'), 'utf8'),
);
const operatorNames = new Set(operators.map((o) => o.name));

// --- code highlighting ----------------------------------------------------------------------

const escapeHtml = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const LITERAL_KEYWORDS = new Set([
  ts.SyntaxKind.TrueKeyword,
  ts.SyntaxKind.FalseKeyword,
  ts.SyntaxKind.NullKeyword,
  ts.SyntaxKind.UndefinedKeyword,
]);

/** A contextual keyword (`from`, `type`, `of`...) used as a name: `from(users)`, `x.type`. */
const isContextual = (kind, code, scanner) =>
  kind >= ts.SyntaxKind.FirstContextualKeyword &&
  kind <= ts.SyntaxKind.LastContextualKeyword &&
  /^\s*(<[^()]*>)?\s*\(/.test(code.slice(scanner.getTokenEnd()));

/** Wraps tokens in the design system's `tk-*` classes. Works for TypeScript and, roughly, C#. */
export function highlight(code) {
  const scanner = ts.createScanner(
    ts.ScriptTarget.Latest,
    false,
    ts.LanguageVariant.Standard,
    code,
  );
  let out = '';
  let previous = ts.SyntaxKind.Unknown;
  let templateDepth = 0;
  for (let kind = scanner.scan(); kind !== ts.SyntaxKind.EndOfFileToken; kind = scanner.scan()) {
    if (kind === ts.SyntaxKind.CloseBraceToken && templateDepth > 0) {
      kind = scanner.reScanTemplateToken(false);
      if (kind === ts.SyntaxKind.TemplateTail) templateDepth--;
    }
    if (kind === ts.SyntaxKind.TemplateHead) templateDepth++;
    const text = scanner.getTokenText();
    const html = escapeHtml(text);
    let cls = '';
    if (
      kind === ts.SyntaxKind.SingleLineCommentTrivia ||
      kind === ts.SyntaxKind.MultiLineCommentTrivia
    ) {
      cls = 'tk-com';
    } else if (
      kind === ts.SyntaxKind.StringLiteral ||
      (kind >= ts.SyntaxKind.FirstTemplateToken && kind <= ts.SyntaxKind.LastTemplateToken)
    ) {
      cls = 'tk-str';
    } else if (
      kind === ts.SyntaxKind.NumericLiteral ||
      kind === ts.SyntaxKind.BigIntLiteral ||
      LITERAL_KEYWORDS.has(kind)
    ) {
      cls = 'tk-num';
    } else if (
      kind >= ts.SyntaxKind.FirstKeyword &&
      kind <= ts.SyntaxKind.LastKeyword &&
      !isContextual(kind, code, scanner)
    ) {
      cls = 'tk-kw';
    } else if (kind === ts.SyntaxKind.Identifier || isContextual(kind, code, scanner)) {
      const isCall = /^\s*(<[^()]*>)?\s*\(/.test(code.slice(scanner.getTokenEnd()));
      const camel = text[0].toLowerCase() + text.slice(1);
      if (operatorNames.has(camel) && (isCall || previous === ts.SyntaxKind.DotToken))
        cls = 'tk-kw';
      else if (isCall) cls = 'tk-fn';
    }
    out += cls ? `<span class="${cls}">${html}</span>` : html;
    if (kind !== ts.SyntaxKind.WhitespaceTrivia && kind !== ts.SyntaxKind.NewLineTrivia)
      previous = kind;
  }
  return out;
}

const codeBlock = (code) =>
  `<pre class="lts-code"><code>${highlight(code.replace(/\n+$/, ''))}</code></pre>`;

// --- markdown ---------------------------------------------------------------------------------

const slugify = (s) =>
  s
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/&[a-z]+;/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** `where` or `where()` in inline code links to the operator's page. */
function inlineCode(text) {
  const name = text.replace(/\(\)$/, '');
  const code = `<code class="lts-inline-code">${escapeHtml(text)}</code>`;
  return operatorNames.has(name) ? `<a class="op-link" href="operators/${name}">${code}</a>` : code;
}

function createMarked(headings) {
  const marked = new Marked({ gfm: true });
  marked.use({
    renderer: {
      code({ text }) {
        return codeBlock(text);
      },
      codespan({ text }) {
        return inlineCode(text);
      },
      heading({ tokens, depth }) {
        const html = this.parser.parseInline(tokens);
        if (depth === 1) return '';
        const id = slugify(html);
        if (depth <= 3) headings.push({ id, depth, text: html.replace(/<[^>]+>/g, '') });
        return `<h${depth} id="${id}">${html}</h${depth}>`;
      },
      table(token) {
        const head = token.header
          .map((c) => `<th>${this.parser.parseInline(c.tokens)}</th>`)
          .join('');
        const rows = token.rows
          .map(
            (r) =>
              `<tr>${r.map((c) => `<td>${this.parser.parseInline(c.tokens)}</td>`).join('')}</tr>`,
          )
          .join('');
        return `<div class="table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
      },
      link({ href, tokens }) {
        const text = this.parser.parseInline(tokens);
        const internal = href.replace(/^(\.\.\/)*docs\/LINQ-DIFFERENCES\.md/, 'differences');
        const external = /^https?:/.test(internal);
        return `<a class="lts-link" href="${escapeHtml(internal)}"${external ? ' target="_blank" rel="noopener"' : ''}>${text}</a>`;
      },
      html({ text }) {
        return text.startsWith('<!--') ? '' : text;
      },
    },
  });
  return marked;
}

/** A markdown page: its `#` heading becomes the title, the rest the body. */
function renderPage(markdown) {
  const headings = [];
  const title = /^# (.+)$/m.exec(markdown)?.[1] ?? '';
  const html = createMarked(headings).parse(markdown);
  const description = /^# .+\n+([^\n#|<][^\n]+)/m.exec(markdown)?.[1] ?? '';
  return {
    title: title.replace(/`/g, ''),
    titleHtml: createMarked([]).parseInline(title),
    description: plain(description),
    html,
    headings,
  };
}

const inline = (md) => createMarked([]).parseInline(md);
const plain = (md) =>
  md
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');

// --- pages ------------------------------------------------------------------------------------

const guideDir = path.join(docsApp, 'content/guide');
const guide = fs
  .readdirSync(guideDir)
  .filter((f) => /^\d+-.+\.md$/.test(f))
  .sort((a, b) => parseInt(a) - parseInt(b))
  .map((f) => ({
    slug: f.replace(/^\d+-|\.md$/g, ''),
    ...renderPage(fs.readFileSync(path.join(guideDir, f), 'utf8')),
  }));

const differences = renderPage(
  fs.readFileSync(path.join(root, 'docs/LINQ-DIFFERENCES.md'), 'utf8'),
);

const firstSentence = (text) => /^.*?[.!?](?=\s|$)/s.exec(text.replace(/\n+/g, ' '))?.[0] ?? text;

/** The `code` of every diagram spec in projects/docs/src/app/diagrams/specs.ts, by operator. */
function readDiagramCode() {
  const file = path.join(docsApp, 'src/app/diagrams/specs.ts');
  const sf = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  const codes = new Map();
  const visit = (node) => {
    if (
      ts.isVariableDeclaration(node) &&
      node.name.getText(sf) === 'diagrams' &&
      node.initializer
    ) {
      for (const prop of node.initializer.properties ?? []) {
        if (!ts.isPropertyAssignment(prop) || !ts.isObjectLiteralExpression(prop.initializer))
          continue;
        const code = prop.initializer.properties.find((p) => p.name?.getText(sf) === 'code');
        if (code && ts.isPropertyAssignment(code) && ts.isStringLiteralLike(code.initializer)) {
          codes.set(prop.name.getText(sf).replace(/['"]/g, ''), code.initializer.text);
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return codes;
}

const diagramCode = readDiagramCode();
// Sources (from, querySignal) start a query: there is nothing to draw.
const missingDiagrams = operators
  .filter((o) => o.category !== 'Sources' && !diagramCode.has(o.name))
  .map((o) => o.name);
if (missingDiagrams.length) {
  console.error(`site: no diagram in diagrams/specs.ts for: ${missingDiagrams.join(', ')}`);
  process.exit(1);
}

const siteOperators = operators.map((o) => ({
  diagramCodeHtml: diagramCode.has(o.name) ? codeBlock(diagramCode.get(o.name)) : '',
  name: o.name,
  category: o.category,
  linq: o.linq,
  same: o.differences.length === 0,
  fluentOnly: o.fluentOnly,
  summary: plain(firstSentence(o.description)),
  // Shown inside a link (the operator tile), so it must not contain links itself.
  summaryHtml: inline(firstSentence(o.description)).replace(
    /<a class="op-link"[^>]*>(.*?)<\/a>/g,
    '$1',
  ),
  descriptionHtml: createMarked([]).parse(o.description),
  differencesHtml: o.differences.map(inline),
  fluentExamples: o.fluentExamples.map(codeBlock),
  pipeExamples: o.fluentOnly ? [] : o.examples.map(codeBlock),
  fluentSignatures: o.fluent.map((s) => codeBlock(s.replace(/;$/, ''))),
  pipeSignatures: o.fluentOnly ? [] : o.signatures.map((s) => codeBlock(s)),
  source: o.source,
}));

const csharp = codeBlock(`var adults = users
    .Where(u => u.Age >= 18)
    .OrderBy(u => u.LastName)
    .ThenBy(u => u.FirstName)
    .Select(u => u.FullName);`);
const typescript = codeBlock(`readonly adults = from(this.users)
  .where((u) => u.age >= 18)
  .orderBy((u) => u.lastName)
  .thenBy((u) => u.firstName)
  .select((u) => u.fullName);`);
const install = codeBlock('npm install linq-to-signal');

const siteData = {
  categories,
  operators: siteOperators,
  guide,
  differences,
  home: { csharp, typescript, install },
};

// --- tokens.css ---------------------------------------------------------------------------------

function tokensCss() {
  const t = JSON.parse(fs.readFileSync(path.join(docsApp, 'src/styles/tokens.json'), 'utf8'));
  const [first, ...rest] = t.color.themes.map((th) => th.id);
  const value = (v, theme) => (typeof v === 'string' ? v : (v[theme] ?? v[first]));
  const themed = [...t.color.tokens, ...(t.shadow?.tokens ?? [])];
  const decls = (theme) =>
    themed.map((tok) => `  --${tok.name}: ${value(tok.value, theme)};`).join('\n');
  const plainFamilies = Object.entries(t).filter(
    ([k, v]) =>
      !['name', 'version', 'color', 'type', 'shadow'].includes(k) && Array.isArray(v?.tokens),
  );
  const lines = [
    `/* ${t.name} — generated from tokens.json by scripts/site-content.mjs. */`,
    `:root {\n${decls(first)}\n  color-scheme: ${first};\n}`,
  ];
  for (const theme of rest) {
    lines.push(
      `@media (prefers-color-scheme: ${theme}) {\n  :root:not([data-theme='${first}']) {\n${decls(theme).replace(/^/gm, '  ')}\n    color-scheme: ${theme};\n  }\n}`,
      `:root[data-theme='${theme}'] {\n${decls(theme)}\n  color-scheme: ${theme};\n}`,
    );
  }
  const other = plainFamilies.flatMap(([, fam]) =>
    fam.tokens.map((tok) => `  --${tok.name}: ${tok.value};`),
  );
  const fonts = Object.entries(t.type.families).map(([k, v]) => `  --font-${k}: ${v};`);
  lines.push(`:root {\n${[...other, ...fonts].join('\n')}\n}`);
  for (const group of t.type.groups) {
    for (const s of group.styles) {
      const family = s.family ?? group.family;
      lines.push(
        `.t-${s.name} {\n  font-family: var(--font-${family});\n  font-size: ${s.fontSize};\n  line-height: ${s.lineHeight};\n  font-weight: ${s.fontWeight};${s.letterSpacing ? `\n  letter-spacing: ${s.letterSpacing};` : ''}\n}`,
      );
    }
  }
  return `${lines.join('\n\n')}\n`;
}

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'site-data.json'), `${JSON.stringify(siteData)}\n`);
fs.writeFileSync(path.join(outDir, 'tokens.css'), tokensCss());
console.log(
  `site: ${siteOperators.length} operators, ${guide.length} guide pages, differences, tokens.css -> ${path.relative(root, outDir)}`,
);
