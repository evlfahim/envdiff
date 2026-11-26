import type { ParsedEnv } from './parser.js';

export type CellStatus = 'missing' | 'empty' | 'set';
export type RowStatus = 'missing' | 'empty' | 'changed' | 'same';

export interface DriftRow {
  key: string;
  /** Per-environment cell status. Never contains values. */
  cells: Record<string, CellStatus>;
  /** Row-level summary across all environments. */
  status: RowStatus;
}

export interface DriftMatrix {
  environments: string[];
  rows: DriftRow[];
}

/**
 * Build a keys × environments drift matrix. Values are used only to
 * determine equality and are never exposed in the output.
 */
export function buildDriftMatrix(envs: Record<string, ParsedEnv>): DriftMatrix {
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

  const rows: DriftRow[] = keyOrder.map((key) => {
    const cells: Record<string, CellStatus> = {};
    const values: string[] = [];
    let anyMissing = false;
    let anyEmpty = false;
    for (const env of environments) {
      const entry = envs[env].get(key);
      if (!entry) {
        cells[env] = 'missing';
        anyMissing = true;
        continue;
      }
      if (entry.value === '') {
        cells[env] = 'empty';
        anyEmpty = true;
        continue;
      }
      cells[env] = 'set';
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
