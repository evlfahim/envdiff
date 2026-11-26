import { describe, it, expect } from 'vitest';
import { parseEnv } from './parser.js';

describe('parseEnv', () => {
  it('parses simple key=value pairs', () => {
    const p = parseEnv('A=1\nB=two\n');
    expect(p.get('A')?.value).toBe('1');
    expect(p.get('B')?.value).toBe('two');
    expect(p.keys()).toEqual(['A', 'B']);
  });

  it('preserves comments, blank lines, ordering', () => {
    const text = '# header\nA=1\n\n# mid\nB=2\n';
    const p = parseEnv(text);
    expect(p.lines.map((l) => l.type)).toEqual(['comment', 'entry', 'blank', 'comment', 'entry']);
    expect(p.lines[0]).toMatchObject({ type: 'comment', text: 'header' });
    expect(p.lines[3]).toMatchObject({ type: 'comment', text: 'mid' });
    expect(p.entries.map((e) => e.key)).toEqual(['A', 'B']);
  });

  it('handles double quotes with escapes', () => {
    const p = parseEnv('A="hello\\nworld"\n');
    expect(p.get('A')?.value).toBe('hello\nworld');
    expect(p.get('A')?.quote).toBe('double');
  });

  it('handles single quotes literally', () => {
    const p = parseEnv("A='hello\\nworld'\n");
    expect(p.get('A')?.value).toBe('hello\\nworld');
    expect(p.get('A')?.quote).toBe('single');
  });

  it('handles inline comments on unquoted values', () => {
    const p = parseEnv('A=value # trailing note\n');
    expect(p.get('A')?.value).toBe('value');
    expect(p.get('A')?.inlineComment).toBe('trailing note');
  });

  it('keeps # inside unquoted value without preceding space', () => {
    const p = parseEnv('A=abc#def\n');
    expect(p.get('A')?.value).toBe('abc#def');
  });

  it('handles inline comments after quoted values', () => {
    const p = parseEnv('A="v" # note\n');
    expect(p.get('A')?.value).toBe('v');
    expect(p.get('A')?.inlineComment).toBe('note');
  });

  it('handles export prefix', () => {
    const p = parseEnv('export A=1\n');
    expect(p.get('A')?.value).toBe('1');
    expect(p.get('A')?.exported).toBe(true);
  });

  it('last wins for duplicate keys', () => {
    const p = parseEnv('A=1\nA=2\n');
    expect(p.get('A')?.value).toBe('2');
    expect(p.entries).toHaveLength(2);
  });

  it('handles empty values and empty file', () => {
    expect(parseEnv('A=\n').get('A')?.value).toBe('');
    expect(parseEnv('').entries).toHaveLength(0);
  });

  it('records 1-based line numbers', () => {
    const p = parseEnv('# c\nA=1\n\nB=2\n');
    expect(p.get('A')?.line).toBe(2);
    expect(p.get('B')?.line).toBe(4);
  });

  it('handles CRLF line endings', () => {
    const p = parseEnv('A=1\r\nB=2\r\n');
    expect(p.get('A')?.value).toBe('1');
    expect(p.get('B')?.value).toBe('2');
  });
});
