# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-11-26

### Added

- Comment-preserving `.env` parser (quotes, comments, blank lines, ordering)
- Lint checks: duplicate keys, unquoted values, trailing whitespace, empty values
- Multi-environment drift matrix (keys × environments, status only)
- Redaction/fingerprint logic (key names + hash/length, never values)
- Safe report exporters: Markdown, HTML, JSON (values stripped)
- CLI commands: `diff`, `matrix`, `template`, `check`, `report --format`, `packages`
- Monorepo nearest-.env resolution and per-package scoping
- CI mode (`--fail-on-drift`) with GitHub Actions workflow example
- Static web report viewer (no backend) with `copy-report` helper
- VS Code extension: drift panel, inline warnings, key autocomplete
- `envdiff-core` library API for plugin wrapping
- Sample fixture project and full test suite
