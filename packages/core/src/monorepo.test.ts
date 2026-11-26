import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { findNearestEnv, resolveMonorepo } from './monorepo.js';

let root: string;

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'envdiff-mono-'));
  // root .env
  writeFileSync(join(root, '.env'), 'ROOT_KEY=root\n');
  writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'root-pkg', workspaces: ['packages/*'] }));
  // package with own .env
  mkdirSync(join(root, 'packages', 'api'), { recursive: true });
  writeFileSync(join(root, 'packages', 'api', 'package.json'), JSON.stringify({ name: '@scope/api' }));
  writeFileSync(join(root, 'packages', 'api', '.env'), 'API_KEY=x\n');
  // package without own .env — should resolve root .env
  mkdirSync(join(root, 'packages', 'web'), { recursive: true });
  writeFileSync(join(root, 'packages', 'web', 'package.json'), JSON.stringify({ name: '@scope/web' }));
  // nested package without .env — resolves nearest ancestor (root)
  mkdirSync(join(root, 'packages', 'api', 'nested'), { recursive: true });
});

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe('findNearestEnv', () => {
  it('finds nearest .env in the directory itself', () => {
    expect(findNearestEnv(join(root, 'packages', 'api'))).toBe(join(root, 'packages', 'api', '.env'));
  });
  it('walks up to ancestor .env', () => {
    expect(findNearestEnv(join(root, 'packages', 'web'))).toBe(join(root, '.env'));
  });
  it('returns null when no .env exists', () => {
    const empty = mkdtempSync(join(tmpdir(), 'envdiff-empty-'));
    try {
      expect(findNearestEnv(empty)).toBeNull();
    } finally {
      rmSync(empty, { recursive: true, force: true });
    }
  });
});

describe('resolveMonorepo', () => {
  it('discovers root and workspace packages with nearest .env resolution', () => {
    const packages = resolveMonorepo(root);
    const names = packages.map((p) => p.name);
    expect(names).toContain('root-pkg');
    expect(names).toContain('@scope/api');
    expect(names).toContain('@scope/web');
    const api = packages.find((p) => p.name === '@scope/api')!;
    const web = packages.find((p) => p.name === '@scope/web')!;
    expect(api.envFile).toBe(join(root, 'packages', 'api', '.env'));
    expect(web.envFile).toBe(join(root, '.env'));
  });
});
