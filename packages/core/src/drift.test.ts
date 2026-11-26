import { describe, it, expect } from 'vitest';
import { parseEnv } from './parser.js';
import { buildDriftMatrix } from './drift.js';

describe('buildDriftMatrix', () => {
  it('marks keys missing in some environments', () => {
    const m = buildDriftMatrix({
      dev: parseEnv('A=1\nB=2\n'),
      prod: parseEnv('A=1\n'),
    });
    const b = m.rows.find((r) => r.key === 'B')!;
    expect(b.cells).toEqual({ dev: 'set', prod: 'missing' });
    expect(b.status).toBe('missing');
  });

  it('marks changed values without exposing them', () => {
    const m = buildDriftMatrix({
      dev: parseEnv('A=one\n'),
      prod: parseEnv('A=two\n'),
    });
    const row = m.rows[0];
    expect(row.status).toBe('changed');
    expect(row.cells).toEqual({ dev: 'set', prod: 'set' });
    expect(JSON.stringify(m)).not.toContain('one');
    expect(JSON.stringify(m)).not.toContain('two');
  });

  it('marks identical values as same', () => {
    const m = buildDriftMatrix({
      dev: parseEnv('A=1\n'),
      prod: parseEnv('A=1\n'),
    });
    expect(m.rows[0].status).toBe('same');
  });

  it('marks empty values as empty', () => {
    const m = buildDriftMatrix({
      dev: parseEnv('A=\n'),
      prod: parseEnv('A=\n'),
    });
    expect(m.rows[0].status).toBe('empty');
    expect(m.rows[0].cells).toEqual({ dev: 'empty', prod: 'empty' });
  });

  it('missing beats empty and changed', () => {
    const m = buildDriftMatrix({
      dev: parseEnv('A=\n'),
      prod: parseEnv(''),
    });
    expect(m.rows[0].status).toBe('missing');
  });

  it('unions keys in first-seen order', () => {
    const m = buildDriftMatrix({
      dev: parseEnv('B=1\nA=2\n'),
      prod: parseEnv('C=3\nB=1\n'),
    });
    expect(m.rows.map((r) => r.key)).toEqual(['B', 'A', 'C']);
    expect(m.environments).toEqual(['dev', 'prod']);
  });

  it('handles empty environments', () => {
    const m = buildDriftMatrix({ dev: parseEnv(''), prod: parseEnv('') });
    expect(m.rows).toEqual([]);
  });
});
