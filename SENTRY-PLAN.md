# EnvDiff

> A local-first CLI and VS Code extension that compares .env files across projects and environments, flags missing/mismatched keys by key name (never values), and exports a safe redacted report.

Task: EnvDiff: compare .env files across projects and environments, flag missing/mismatched keys without leaking values, and export a safe report; better than raw diff by making config drift readable. #devtools #vscode #web _(idea from Jarvis)_

## Why it is better than what exists
- Raw diff: shows values and line noise instead of a readable drift matrix
- dotenv-diff: scans code references but does not compare .env files across environments
- Luv-Goel/dotenv: diffs two files but has no safe report, no redaction guarantees, and no VS Code integration
- vscode-dotenv-diff: only checks missing/unused keys against one .env, not multi-environment drift
- ubgo/dotenv: comment-preserving parser but no cross-environment comparison or safe export

## Features
- Parse .env files preserving comments, blank lines, ordering, and quoting
- Multi-environment drift matrix: keys × environments showing missing/changed/empty status without values
- Redacted comparison: reports key names and drift status only, never values (optional hash/length fingerprints)
- Safe report export: Markdown/HTML/JSON report with values stripped, safe to commit or share
- .env.example template generation from real files (keys only)
- Duplicate key, unquoted-value, and trailing-whitespace lint checks
- Monorepo support: nearest-.env resolution per package
- VS Code extension: inline drift warnings, key autocomplete, and a drift panel
- CI mode: exit non-zero on drift for pipeline gating
- Library API so the core can be wrapped as a plugin

## Stack
TypeScript/Node (CLI + core library), VS Code extension via the same core, plain web report viewer (no paid services)

## Becoming a plugin
VS Code extension wrapping the shared core library; core is a standalone npm package (envdiff-core) so the CLI, extension, and web report all reuse it

## Steps
- [x] 1. Scaffold npm workspace: packages/core, packages/cli, packages/vscode-ext, packages/web; add vitest and a sample fixture project
- [x] 2. Implement comment-preserving .env parser in core with tests (quotes, comments, blank lines, ordering)
- [x] 3. Implement lint checks (duplicates, unquoted values, trailing whitespace, empty values) with tests
- [x] 4. Implement multi-file drift matrix builder (keys × environments, status only) with tests
- [x] 5. Implement redaction/fingerprint logic (key names + hash/length, never values) with tests
- [x] 6. Implement safe report exporters (Markdown, HTML, JSON) with tests verifying no values leak
- [x] 7. Implement CLI commands: diff, matrix, template, check, report --format with exit codes
- [x] 8. Add monorepo nearest-.env resolution and per-package scoping with tests
- [x] 9. Add CI mode (--fail-on-drift) and GitHub Actions workflow example
- [x] 10. Build web report viewer from JSON export (static, no backend)
- [x] 11. Build VS Code extension: drift panel, inline warnings, key autocomplete, reusing envdiff-core
- [x] 12. Write README with quickstart, CLI usage, report export, and plugin-wrapping instructions
- [x] 13. Fix the isMain/bin guard so `npx envdiff` and `./node_modules/.bin/envdiff` actually run the CLI
- [x] 14. Make `envdiff packages` exit 2 with an error for a nonexistent root instead of printing an empty table
- [ ] 15. Print absolute .env paths in `envdiff packages` output
- [ ] 16. Document or automate copying report.json into packages/web/dist (or serve the repo root) for the web viewer
