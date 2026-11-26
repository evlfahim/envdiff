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
