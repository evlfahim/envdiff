import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseEnv } from 'envdiff-core';
import { collectEnvFiles, computeDiagnostics, buildAutocompleteItems, buildDriftPanelData } from './drift-model.js';

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'envdiff-ext-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

describe('collectEnvFiles', () => {
  it('finds root and package .env files', () => {
    writeFileSync(join(dir, '.env'), 'A=1\n');
    mkdirSync(join(dir, 'packages', 'api'), { recursive: true });
    writeFileSync(join(dir, 'packages', 'api', '.env'), 'B=2\n');
    const files = collectEnvFiles(dir);
    expect(files.map((f) => f.name).sort()).toEqual(['.env', join('packages', 'api', '.env')].sort());
  });
});

describe('computeDiagnostics', () => {
  it('returns lint issues without values', () => {
    const issues = computeDiagnostics('A=1\nA=2\nB=\n');
    expect(issues.length).toBeGreaterThan(0);
    for (const i of issues) {
      expect(i.message).not.toContain('=1');
      expect(i.message).not.toContain('=2');
    }
  });
});

describe('buildAutocompleteItems', () => {
  it('marks missing keys first', () => {
    const envs = {
      '.env': parseEnv('A=1\n'),
      'packages/api/.env': parseEnv('A=1\nB=2\n'),
    };
    const items = buildAutocompleteItems(envs, '.env');
    expect(items[0].key).toBe('B');
    expect(items[0].state).toBe('missing');
    expect(items.find((i) => i.key === 'A')?.state).toBe('present');
  });
});

describe('buildDriftPanelData', () => {
  it('reports drift without values', () => {
    const envs = {
      '.env': parseEnv('A=1\nB=2\n'),
      '.env.prod': parseEnv('A=1\nB=3\n'),
    };
    const data = buildDriftPanelData(envs);
    expect(data.hasDrift).toBe(true);
    const b = data.rows.find((r) => r.key === 'B');
    expect(b?.status).toBe('changed');
    expect(JSON.stringify(data)).not.toContain('"1"');
    expect(JSON.stringify(data)).not.toContain('"2"');
    expect(JSON.stringify(data)).not.toContain('"3"');
  });
});
