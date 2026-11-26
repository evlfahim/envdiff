import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, writeFileSync, readFileSync, rmSync, existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { run, parseArgs, envNameFor, EXIT_OK, EXIT_DRIFT, EXIT_ERROR } from './cli.js';

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'envdiff-cli-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

function write(name: string, content: string): string {
  const p = join(dir, name);
  writeFileSync(p, content);
  return p;
}

describe('parseArgs', () => {
  it('parses command, files and options', () => {
    const opts = parseArgs(['report', 'a.env', 'b.env', '--format', 'json', '--out', 'out.json']);
    expect(opts.command).toBe('report');
    expect(opts.files).toEqual(['a.env', 'b.env']);
    expect(opts.format).toBe('json');
    expect(opts.out).toBe('out.json');
  });
  it('throws on unknown option', () => {
    expect(() => parseArgs(['diff', '--bogus'])).toThrow();
  });
});

describe('envNameFor', () => {
  it('maps filenames to environment names', () => {
    expect(envNameFor('.env')).toBe('default');
    expect(envNameFor('.env.production')).toBe('production');
    expect(envNameFor('/x/y/.env.staging')).toBe('staging');
  });
});

describe('run', () => {
  it('diff exits 1 on drift and prints matrix without values', () => {
    const a = write('.env', 'A=1\nB=2\n');
    const b = write('.env.production', 'A=1\nB=3\n');
    const code = run(['diff', a, b]);
    expect(code).toBe(EXIT_DRIFT);
  });
  it('diff exits 0 when identical', () => {
    const a = write('.env', 'A=1\n');
    const b = write('.env.production', 'A=1\n');
    expect(run(['diff', a, b])).toBe(EXIT_OK);
  });
  it('template generates keys-only file', () => {
    const a = write('.env', '# comment\nA=secret\nB=\n');
    const out = join(dir, 'out.example');
    const code = run(['template', a, '--out', out]);
    expect(code).toBe(EXIT_OK);
    const content = readFileSync(out, 'utf8');
    expect(content).toContain('A=');
    expect(content).toContain('B=');
    expect(content).not.toContain('secret');
  });
  it('check exits 1 on lint issues', () => {
    const a = write('.env', 'A=1\nA=2\n');
    expect(run(['check', a])).toBe(EXIT_DRIFT);
  });
  it('check exits 0 on clean file', () => {
    const a = write('.env', 'A="1"\n');
    expect(run(['check', a])).toBe(EXIT_OK);
  });
  it('report writes markdown to file without values', () => {
    const a = write('.env', 'A=supersecret\n');
    const b = write('.env.production', 'A=supersecret\n');
    const out = join(dir, 'report.md');
    const code = run(['report', a, b, '--format', 'markdown', '--out', out]);
    expect(code).toBe(EXIT_OK);
    const content = readFileSync(out, 'utf8');
    expect(content).not.toContain('supersecret');
    expect(content).toContain('A');
  });
  it('report writes json to file', () => {
    const a = write('.env', 'A=1\n');
    const out = join(dir, 'report.json');
    expect(run(['report', a, '--format', 'json', '--out', out])).toBe(EXIT_OK);
    const parsed = JSON.parse(readFileSync(out, 'utf8'));
    expect(parsed.environments).toContain('default');
    expect(JSON.stringify(parsed)).not.toContain('"1"');
  });
  it('report rejects unknown format', () => {
    const a = write('.env', 'A=1\n');
    expect(run(['report', a, '--format', 'xml'])).toBe(EXIT_ERROR);
  });
  it('diff requires at least 2 files', () => {
    const a = write('.env', 'A=1\n');
    expect(run(['diff', a])).toBe(EXIT_ERROR);
  });
  it('help exits 0', () => {
    expect(run(['--help'])).toBe(EXIT_OK);
  });
});

describe('packages command', () => {
  it('lists monorepo packages with nearest .env', () => {
    const root = mkdtempSync(join(tmpdir(), 'envdiff-cli-mono-'));
    try {
      writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'root-pkg', workspaces: ['packages/*'] }));
      writeFileSync(join(root, '.env'), 'A=1\n');
      mkdirSync(join(root, 'packages', 'api'), { recursive: true });
      writeFileSync(join(root, 'packages', 'api', 'package.json'), JSON.stringify({ name: '@scope/api' }));
      writeFileSync(join(root, 'packages', 'api', '.env'), 'B=2\n');
      const out = join(root, 'out.md');
      const code = run(['packages', root, '--out', out]);
      expect(code).toBe(0);
      const content = readFileSync(out, 'utf8');
      expect(content).toContain(join(root, 'packages', 'api', '.env'));
      expect(content).toContain(join(root, '.env'));
      expect(content).toContain(`| @scope/api | ${join(root, 'packages', 'api', '.env')} |`);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('exits 2 with an error for a nonexistent root', () => {
    const root = join(tmpdir(), 'envdiff-does-not-exist-' + Date.now());
    expect(run(['packages', root])).toBe(EXIT_ERROR);
  });

  it('exits 2 with an error when root is a file', () => {
    const f = write('.env', 'A=1\n');
    expect(run(['packages', f])).toBe(EXIT_ERROR);
  });
});

describe('CI mode (--fail-on-drift / --no-fail-on-drift)', () => {
  it('report exits 1 on drift with --fail-on-drift', () => {
    const a = write('.env', 'A=1\n');
    const b = write('.env.production', 'A=2\n');
    expect(run(['report', a, b, '--fail-on-drift'])).toBe(EXIT_DRIFT);
  });
  it('report exits 0 on drift without --fail-on-drift', () => {
    const a = write('.env', 'A=1\n');
    const b = write('.env.production', 'A=2\n');
    expect(run(['report', a, b])).toBe(EXIT_OK);
  });
  it('diff exits 0 on drift with --no-fail-on-drift', () => {
    const a = write('.env', 'A=1\n');
    const b = write('.env.production', 'A=2\n');
    expect(run(['diff', a, b, '--no-fail-on-drift'])).toBe(EXIT_OK);
  });
  it('check exits 1 on lint issues even with --no-fail-on-drift', () => {
    const a = write('.env', 'A=1\nA=2\n');
    expect(run(['check', a, '--no-fail-on-drift'])).toBe(EXIT_DRIFT);
  });
  it('check exits 0 on drift with --no-fail-on-drift', () => {
    const a = write('.env', 'A="1"\n');
    const b = write('.env.production', 'A="2"\n');
    expect(run(['check', a, b, '--no-fail-on-drift'])).toBe(EXIT_OK);
  });
});
