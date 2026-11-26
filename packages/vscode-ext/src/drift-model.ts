import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parseEnv, lintEnv, buildDriftMatrix, type ParsedEnv, type LintIssue } from 'envdiff-core';

export interface EnvFileInfo {
  /** Absolute path to the .env file. */
  path: string;
  /** Display name (relative path from workspace root). */
  name: string;
}

/** Find .env files in a workspace: root plus one level of packages/*. */
export function collectEnvFiles(root: string): EnvFileInfo[] {
  const found: EnvFileInfo[] = [];
  const rootEnv = join(root, '.env');
  if (existsSync(rootEnv)) found.push({ path: rootEnv, name: '.env' });
  const packagesDir = join(root, 'packages');
  if (existsSync(packagesDir)) {
    for (const entry of readdirSync(packagesDir)) {
      const dir = join(packagesDir, entry);
      try {
        if (!statSync(dir).isDirectory()) continue;
      } catch { continue; }
      const env = join(dir, '.env');
      if (existsSync(env)) found.push({ path: env, name: relative(root, env) });
    }
  }
  return found;
}

export interface DiagnosticLike {
  line: number; // 1-based
  message: string;
  severity: 'error' | 'warning';
  source: string;
}

/** Lint diagnostics for a single .env file (never includes values). */
export function computeDiagnostics(text: string): DiagnosticLike[] {
  const { issues } = lintEnv(text);
  return issues.map((i: LintIssue) => ({
    line: i.line,
    message: i.message,
    severity: i.severity === 'error' ? 'error' : 'warning',
    source: 'envdiff',
  }));
}

export interface AutocompleteItem {
  key: string;
  /** 'missing' if absent from the current file, 'present' otherwise. */
  state: 'missing' | 'present';
  /** Environments where the key is set. */
  presentIn: string[];
}

/** Build autocomplete items from all workspace .env files. */
export function buildAutocompleteItems(
  envs: Record<string, ParsedEnv>,
  currentName: string,
): AutocompleteItem[] {
  const current = envs[currentName];
  const currentKeys = new Set(current ? current.keys() : []);
  const presentIn = new Map<string, string[]>();
  for (const [name, env] of Object.entries(envs)) {
    for (const key of env.keys()) {
      const arr = presentIn.get(key) ?? [];
      if (!arr.includes(name)) arr.push(name);
      presentIn.set(key, arr);
    }
  }
  const items: AutocompleteItem[] = [];
  for (const [key, names] of presentIn) {
    items.push({
      key,
      state: currentKeys.has(key) ? 'present' : 'missing',
      presentIn: names,
    });
  }
  items.sort((a, b) => (a.state === b.state ? a.key.localeCompare(b.key) : a.state === 'missing' ? -1 : 1));
  return items;
}

export interface DriftPanelRow {
  key: string;
  cells: Record<string, string>;
  status: string;
}

export interface DriftPanelData {
  environments: string[];
  rows: DriftPanelRow[];
  hasDrift: boolean;
}

/** Build redacted drift data for the panel (no values). */
export function buildDriftPanelData(envs: Record<string, ParsedEnv>): DriftPanelData {
  const matrix = buildDriftMatrix(envs);
  const rows: DriftPanelRow[] = matrix.rows.map((r) => ({
    key: r.key,
    cells: { ...r.cells },
    status: r.status,
  }));
  const hasDrift = rows.some((r) => r.status === 'missing' || r.status === 'changed' || r.status === 'empty');
  return { environments: matrix.environments, rows, hasDrift };
}

export function loadEnvFile(path: string): ParsedEnv {
  return parseEnv(readFileSync(path, 'utf8'));
}
