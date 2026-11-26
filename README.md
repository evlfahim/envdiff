# EnvDiff

**Local-first CLI and VS Code extension that compares `.env` files across projects and environments — flagging missing/mismatched keys by key name (never values) and exporting a safe redacted report.**

Raw `diff` shows values and line noise. EnvDiff turns config drift into a readable keys × environments matrix — key names and statuses only, never values.

> No screenshots yet — `docs/screenshots/` is empty. Contributions welcome.

## Why EnvDiff vs. the alternatives

| Tool | What it does | What it misses |
| --- | --- | --- |
| Raw `diff` | Line-by-line text comparison | Shows values and line noise; no readable drift matrix |
| dotenv-diff | Scans code references | Does not compare `.env` files across environments |
| Luv-Goel/dotenv | Diffs two files | No safe report, no redaction guarantees, no VS Code integration |
| vscode-dotenv-diff | Checks missing/unused keys vs. one `.env` | Not multi-environment drift |
| ubgo/dotenv | Comment-preserving parser | No cross-environment comparison or safe export |
| **EnvDiff** | Multi-environment drift matrix, redacted reports, lint, monorepo support, VS Code extension, CI gating | — |

## Features

- Comment-preserving `.env` parser (quotes, comments, blank lines, ordering)
- Multi-environment drift matrix: keys × environments, status only (missing / changed / empty)
- Redacted comparison: key names + optional hash/length fingerprints — never values
- Safe report export: Markdown / HTML / JSON, values stripped, safe to commit or share
- `.env.example` template generation (keys only)
- Lint checks: duplicate keys, unquoted values, trailing whitespace, empty values
- Monorepo support: nearest-`.env` resolution per package
- VS Code extension: inline warnings, key autocomplete, drift panel
- CI mode: exit non-zero on drift for pipeline gating
- Library API (`envdiff-core`) so the CLI, extension, and web viewer all reuse one core

## Install and run

Requires Node.js >= 18.

```sh
npm install
npm run build

# compare two environments
npx envdiff diff fixtures/sample-project/.env fixtures/sample-project/.env.production

# lint + drift check (CI mode)
npx envdiff check fixtures/sample-project/.env fixtures/sample-project/.env.production

# export a safe redacted report
npx envdiff report fixtures/sample-project/.env fixtures/sample-project/.env.production --format markdown --out report.md
```

## CLI usage

```
envdiff diff <files...>            Show drift matrix (status only)
envdiff matrix <files...>          Show drift matrix (status only)
envdiff template <file> [--out F]  Generate .env.example (keys only)
envdiff check <files...>           Lint + drift check (CI mode)
envdiff report <files...> [--format markdown|html|json] [--out F]
                                  Export a safe redacted report
envdiff packages <root>            List monorepo packages and their nearest .env
```

Options: `--format <fmt>`, `--out <file>`, `--fail-on-drift`, `--no-fail-on-drift`, `-h, --help`.

Exit codes: `0` = clean, `1` = drift/issues found, `2` = error.

Environment names come from the file basename: `.env` → `default`, `.env.production` → `production`.

### Examples

```sh
# drift matrix between local and production
npx envdiff diff .env .env.production

# generate a keys-only .env.example (no values)
npx envdiff template .env --out .env.example

# monorepo: list each package and its nearest .env
npx envdiff packages ./my-monorepo
```

## Report export

`envdiff report` produces a safe, redacted report — key names, drift statuses, lint findings, and optional fingerprints (hash/length) — with values stripped. Safe to commit or share.

```sh
npx envdiff report .env .env.production --format markdown --out report.md
npx envdiff report .env .env.production --format html --out report.html
npx envdiff report .env .env.production --format json --out report.json
```

## CI mode

`envdiff check` and `envdiff diff` exit non-zero on drift by default. Use `--fail-on-drift` to opt into drift gating for `report`, or `--no-fail-on-drift` to disable drift gating (lint issues still fail `check`).

```sh
npx envdiff check .env .env.production --fail-on-drift
```

A GitHub Actions example workflow lives at `.github/workflows/envdiff-ci.yml`.

## Web report viewer

`packages/web` is a static, no-backend viewer for EnvDiff JSON exports.

```sh
npm run build --workspace packages/web
npx envdiff report .env .env.production --format json --out report.json
npm run copy-report --workspace packages/web -- report.json
npx serve packages/web/dist
# open http://localhost:3000/?report=report.json
```

`npm run copy-report --workspace packages/web -- <report.json> [dest-name]` validates the JSON (parses, has a `title`) and copies it into `packages/web/dist/`, so the static viewer can fetch it. It exits 2 with a clear error for missing/invalid/non-report files or path-like dest names. Alternatively, serve the repo root (`npx serve .`) and open `/packages/web/?report=report.json` — but copying into `dist/` is the recommended path.

The viewer loads the JSON report via `?report=<path>`, validates it, and renders the drift matrix and lint sections. It never renders values — only key names, statuses, and fingerprint lengths.

## VS Code extension

`packages/vscode-ext` (`envdiff-vscode`) reuses `envdiff-core`. Features:

- **Inline warnings**: lint diagnostics (duplicates, unquoted values, trailing whitespace, empty values) on `.env` files, never showing values.
- **Key autocomplete**: completions for keys found across workspace `.env` files; missing keys are sorted first.
- **Drift panel**: `EnvDiff: Show Drift Panel` opens a webview with the keys × environments drift matrix (status only, no values).
- `EnvDiff: Refresh Diagnostics` re-runs lint diagnostics.

Build: `npm run build --workspace=packages/vscode-ext`. Install locally with `code --install-extension` after packaging, or press F5 in the extension folder.

## Tests

```sh
npm test           # all workspace tests
npm run typecheck  # typecheck all packages
```

## Plugin-wrapping instructions

The core is a standalone library (`envdiff-core`) so the CLI, VS Code extension, web viewer, or any other tool can reuse it.

```sh
npm install envdiff-core   # or use the workspace package
```

```ts
import {
  parseEnv,
  lintEnv,
  buildDriftMatrix,
  redactMatrix,
  buildReportWithLint,
  toMarkdown,
  toHtml,
  toJson,
  resolveMonorepo,
} from 'envdiff-core';

const parsed = parseEnv(text);                    // comment-preserving parse
const lint = lintEnv(text);                       // duplicates, unquoted, whitespace, empty
const matrix = buildDriftMatrix({ default: parseEnv(a), production: parseEnv(b) });
const redacted = redactMatrix({ default: parseEnv(a), production: parseEnv(b) });
const report = buildReportWithLint({ default: a, production: b }, { title: 'My Report' });
const md = toMarkdown(report);                    // safe redacted export
```

Key APIs:

- `parseEnv(text)` — comment-preserving parser (quotes, comments, blank lines, ordering)
- `lintEnv(text)` — lint checks (duplicates, unquoted values, trailing whitespace, empty values)
- `buildDriftMatrix(envs)` — keys × environments matrix, status only
- `redactMatrix(envs)` / `fingerprint(value)` — redaction + hash/length fingerprints, never values
- `buildReportWithLint(texts, opts)` + `toMarkdown` / `toHtml` / `toJson` — safe report export
- `resolveMonorepo(root)` / `findNearestEnv(dir)` — monorepo nearest-.env resolution

To wrap as a plugin: depend on `envdiff-core`, call the APIs above, and render results in your host (CLI, extension, web, etc.). The VS Code extension in `packages/vscode-ext` is a reference implementation.

## Workspace

- `packages/core` — `envdiff-core`: parser, lint, drift matrix, redaction, report export (library)
- `packages/cli` — `envdiff-cli`: `envdiff` command
- `packages/vscode-ext` — VS Code extension (reuses core)
- `packages/web` — static web report viewer (reuses core)
- `fixtures/sample-project` — sample monorepo-ish fixture

## Commands

- `npm install`
- `npm run build` — build all packages
- `npm test` — run all workspace tests
- `npm run typecheck` — typecheck all packages

See SENTRY-PLAN.md for the full roadmap.
