# EnvDiff

Local-first CLI and VS Code extension that compares .env files across projects and environments, flags missing/mismatched keys by key name (never values), and exports a safe redacted report.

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
# generate a report
npx envdiff report .env .env.production --format json --out report.json
# serve the built viewer (e.g. from packages/web/dist)
npx serve packages/web/dist
# open http://localhost:3000/?report=report.json
```

The viewer loads the JSON report via `?report=<path>`, validates it, and renders the drift matrix and lint sections. It never renders values — only key names, statuses, and fingerprint lengths.
