import { createHash } from 'node:crypto';
import type { ParsedEnv } from './parser.js';
import type { CellStatus, RowStatus } from './drift.js';

export interface Fingerprint {
  /** SHA-256 hex digest of the value. Never reversible. */
  hash: string;
  /** Character length of the value (not bytes). */
  length: number;
}

export interface RedactedEntry {
  key: string;
  line: number;
  quote: 'single' | 'double' | null;
  exported: boolean;
  empty: boolean;
  fingerprint: Fingerprint;
}

export interface RedactedEnv {
  entries: RedactedEntry[];
  keys: string[];
}

export interface RedactedCell {
  status: CellStatus;
  fingerprint?: Fingerprint;
}

export interface RedactedRow {
  key: string;
  cells: Record<string, RedactedCell>;
  status: RowStatus;
}

export interface RedactedMatrix {
  environments: string[];
  rows: RedactedRow[];
}

/** Compute a non-reversible fingerprint of a value. */
export function fingerprint(value: string): Fingerprint {
  return {
    hash: createHash('sha256').update(value, 'utf8').digest('hex'),
    length: value.length,
  };
}

/** Redact a parsed env: key names + fingerprints only, never values. */
export function redactEnv(parsed: ParsedEnv): RedactedEnv {
  const entries: RedactedEntry[] = parsed.entries.map((e) => ({
    key: e.key,
    line: e.line,
    quote: e.quote,
    exported: e.exported,
    empty: e.value === '',
    fingerprint: fingerprint(e.value),
  }));
  return { entries, keys: parsed.keys() };
}

/**
 * Build a redacted drift matrix: key names, per-environment status and
 * fingerprints. Values are used only for equality/fingerprinting and are
 * never included in the output.
 */
export function redactMatrix(envs: Record<string, ParsedEnv>): RedactedMatrix {
  const environments = Object.keys(envs);
  const keyOrder: string[] = [];
  const seen = new Set<string>();
  for (const env of environments) {
    for (const key of envs[env].keys()) {
      if (!seen.has(key)) {
        seen.add(key);
        keyOrder.push(key);
      }
    }
  }

  const rows: RedactedRow[] = keyOrder.map((key) => {
    const cells: Record<string, RedactedCell> = {};
    const values: string[] = [];
    let anyMissing = false;
    let anyEmpty = false;
    for (const env of environments) {
      const entry = envs[env].get(key);
      if (!entry) {
        cells[env] = { status: 'missing' };
        anyMissing = true;
        continue;
      }
      if (entry.value === '') {
        cells[env] = { status: 'empty', fingerprint: fingerprint('') };
        anyEmpty = true;
        continue;
      }
      cells[env] = { status: 'set', fingerprint: fingerprint(entry.value) };
      values.push(entry.value);
    }
    let status: RowStatus;
    if (anyMissing) status = 'missing';
    else if (anyEmpty) status = 'empty';
    else {
      const first = values[0];
      status = values.every((v) => v === first) ? 'same' : 'changed';
    }
    return { key, cells, status };
  });

  return { environments, rows };
}
