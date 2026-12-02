# linq-to-signal

LINQ-style, chainable, lazy query operators for Angular signals.

```ts
readonly names = from(this.users)
  .where((u) => u.age >= this.minAge())
  .orderBy((u) => u.name)
  .select((u) => u.name);
```

- Docs site: https://lofewilter.github.io/linq-to-signal/ (built from `projects/docs`)
- User-facing docs (shown on npm): [projects/linq-to-signal/README.md](projects/linq-to-signal/README.md)
- Behaviour differences from .NET LINQ: [docs/LINQ-DIFFERENCES.md](docs/LINQ-DIFFERENCES.md)

## Development

Requires Node `^22.22.3`, `^24.15.0` or `>=26` (`nvm use` reads `.nvmrc`).

```bash
npm install
npm run test:watch       # vitest in watch mode
npm run test:watch -- where   # only specs matching "where"
npm run check            # format, lint, typecheck, test, build: same as CI
npm run build            # ng-packagr -> dist/linq-to-signal
npm run pack:dry         # list the files that would be published
```

| Script          | What it does                                  |
| --------------- | --------------------------------------------- |
| `test`          | run all specs once                            |
| `test:coverage` | specs + v8 coverage report in `coverage/`     |
| `lint`          | ESLint (typescript-eslint strict + stylistic) |
| `typecheck`     | `tsc --noEmit` over sources and specs         |
| `format`        | Prettier write                                |

## Structure

```
.github/workflows/        ci.yml (checks + Angular 20/21/22/next matrix), release.yml (npm publish)
docs/                     differences from .NET LINQ
projects/linq-to-signal/  the library (own package.json = what gets published)
  src/public-api.ts
  src/lib/core/           from, pipe, operator helpers, types, comparers
  src/lib/operators/      one file + one spec per operator
  src/testing/            spec helpers (not published)
```

The root `package.json` is private and holds only dev tooling. The published package is `projects/linq-to-signal/package.json`, built into `dist/linq-to-signal`.

## Stack

Angular 22 · TypeScript 6.0 · ng-packagr (Angular Package Format) · Vitest · ESLint flat config · Prettier · GitHub Actions with npm trusted publishing.

## License

MIT
