import { describe, it, expect } from 'vitest';
import { parseEnv } from './parser.js';
import { fingerprint, redactEnv, redactMatrix } from './redact.js';

describe('fingerprint', () => {
  it('produces a stable sha256 hash and length', () => {
    const a = fingerprint('secret');
    const b = fingerprint('secret');
    expect(a.hash).toBe(b.hash);
    expect(a.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(a.length).toBe(6);
  });

  it('differs for different values', () => {
    expect(fingerprint('a').hash).not.toBe(fingerprint('b').hash);
  });
});

describe('redactEnv', () => {
  it('never includes values', () => {
    const parsed = parseEnv('API_KEY=supersecret\nOTHER=plain\n');
    const redacted = redactEnv(parsed);
    const json = JSON.stringify(redacted);
    expect(json).not.toContain('supersecret');
    expect(json).not.toContain('plain');
    expect(redacted.keys).toEqual(['API_KEY', 'OTHER']);
    expect(redacted.entries[0].fingerprint.length).toBe('supersecret'.length);
  });

  it('marks empty values', () => {
    const parsed = parseEnv('EMPTY=\n');
    const redacted = redactEnv(parsed);
    expect(redacted.entries[0].empty).toBe(true);
    expect(redacted.entries[0].fingerprint.length).toBe(0);
  });
});

describe('redactMatrix', () => {
  it('builds a redacted matrix with no values', () => {
    const dev = parseEnv('A=one\nB=two\n');
    const prod = parseEnv('A=three\n');
    const matrix = redactMatrix({ dev, prod });
    const json = JSON.stringify(matrix);
    expect(json).not.toContain('one');
    expect(json).not.toContain('two');
    expect(json).not.toContain('three');
    expect(matrix.environments).toEqual(['dev', 'prod']);
    const rowA = matrix.rows.find((r) => r.key === 'A')!;
    expect(rowA.status).toBe('changed');
    expect(rowA.cells.dev.fingerprint?.hash).toBe(fingerprint('one').hash);
    expect(rowA.cells.prod.fingerprint?.hash).toBe(fingerprint('three').hash);
    const rowB = matrix.rows.find((r) => r.key === 'B')!;
    expect(rowB.status).toBe('missing');
    expect(rowB.cells.prod.status).toBe('missing');
    expect(rowB.cells.prod.fingerprint).toBeUndefined();
  });

  it('marks same-value rows as same', () => {
    const a = parseEnv('K=same\n');
    const b = parseEnv('K=same\n');
    const matrix = redactMatrix({ a, b });
    expect(matrix.rows[0].status).toBe('same');
  });
});
