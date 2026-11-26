import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const script = resolve(__dirname, '../scripts/copy-report.mjs');
const distDir = resolve(__dirname, '../dist');

let tmp: string;
beforeEach(() => { tmp = mkdtempSync(join(tmpdir(), 'envdiff-copy-')); });
afterEach(() => { rmSync(tmp, { recursive: true, force: true }); });

describe('copy-report script', () => {
  it('copies a valid report into dist', () => {
    const src = join(tmp, 'r.json');
    writeFileSync(src, JSON.stringify({ title: 'T', environments: [], matrix: { rows: [] }, lint: {} }));
    const dest = join(distDir, 'test-report.json');
    rmSync(dest, { force: true });
    const out = execFileSync('node', [script, src, 'test-report.json'], { encoding: 'utf8' });
    expect(out).toContain('Copied');
    expect(JSON.parse(readFileSync(dest, 'utf8')).title).toBe('T');
    rmSync(dest, { force: true });
  });

  it('rejects a missing file with exit 2', () => {
    const r = spawnSync('node', [script, join(tmp, 'nope.json')], { encoding: 'utf8' });
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('not found');
  });

  it('rejects invalid JSON with exit 2', () => {
    const src = join(tmp, 'bad.json');
    writeFileSync(src, 'not json');
    const r = spawnSync('node', [script, src], { encoding: 'utf8' });
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('not valid JSON');
  });

  it('rejects a non-report JSON with exit 2', () => {
    const src = join(tmp, 'other.json');
    writeFileSync(src, JSON.stringify({ foo: 1 }));
    const r = spawnSync('node', [script, src], { encoding: 'utf8' });
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('missing title');
  });

  it('rejects path-like dest names', () => {
    const src = join(tmp, 'r.json');
    writeFileSync(src, JSON.stringify({ title: 'T' }));
    const r = spawnSync('node', [script, src, '../evil.json'], { encoding: 'utf8' });
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('plain file name');
  });
});
