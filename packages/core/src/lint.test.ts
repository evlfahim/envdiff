import { describe, it, expect } from 'vitest';
import { lintEnv } from './lint.js';

describe('lintEnv', () => {
  it('flags duplicate keys', () => {
    const r = lintEnv('A=1\nB=2\nA=3\n');
    const dups = r.issues.filter((i) => i.rule === 'duplicate-key');
    expect(dups).toHaveLength(2);
    expect(dups.map((d) => d.line)).toEqual([1, 3]);
    expect(dups[0].key).toBe('A');
    expect(dups[0].severity).toBe('error');
  });

  it('flags unquoted values', () => {
    const r = lintEnv('A=hello\nB="quoted"\n');
    const unq = r.issues.filter((i) => i.rule === 'unquoted-value');
    expect(unq).toHaveLength(1);
    expect(unq[0].key).toBe('A');
  });

  it('flags trailing whitespace', () => {
    const r = lintEnv('A=1 \nB=2\t\n');
    const tw = r.issues.filter((i) => i.rule === 'trailing-whitespace');
    expect(tw.map((i) => i.line)).toEqual([1, 2]);
  });

  it('flags empty values', () => {
    const r = lintEnv('A=\nB=""\n');
    const empty = r.issues.filter((i) => i.rule === 'empty-value');
    expect(empty).toHaveLength(2);
  });

  it('does not flag empty unquoted value as unquoted', () => {
    const r = lintEnv('A=\n');
    expect(r.issues.filter((i) => i.rule === 'unquoted-value')).toHaveLength(0);
    expect(r.issues.filter((i) => i.rule === 'empty-value')).toHaveLength(1);
  });

  it('returns no issues for clean file', () => {
    const r = lintEnv('A="1"\nB="two"\n');
    expect(r.issues).toHaveLength(0);
  });

  it('sorts issues by line', () => {
    const r = lintEnv('A=1 \nB=2\nA=3\n');
    const lines = r.issues.map((i) => i.line);
    expect(lines).toEqual([...lines].sort((a, b) => a - b));
  });
});
