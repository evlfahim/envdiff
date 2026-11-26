import { describe, it, expect } from 'vitest';
import { renderReport, validateReport, escapeHtml } from './render.js';
import type { ReportData } from 'envdiff-core';

const report: ReportData = {
  title: 'Test <Report>',
  generatedAt: '2026-01-01T00:00:00.000Z',
  environments: ['dev', 'prod'],
  matrix: {
    environments: ['dev', 'prod'],
    rows: [
      {
        key: 'API_KEY',
        cells: {
          dev: { status: 'set', fingerprint: { hash: 'abc123', length: 8 } },
          prod: { status: 'missing' },
        },
        status: 'missing',
      },
      {
        key: 'DB_URL',
        cells: {
          dev: { status: 'set', fingerprint: { hash: 'def456', length: 20 } },
          prod: { status: 'set', fingerprint: { hash: 'def456', length: 20 } },
        },
        status: 'same',
      },
    ],
  },
  lint: {
    dev: [{ rule: 'duplicate-key', severity: 'error', line: 3, key: 'X', message: 'Duplicate key "X"' }],
    prod: [],
  },
};

describe('renderReport', () => {
  it('renders title, environments, matrix and lint', () => {
    const html = renderReport(report);
    expect(html).toContain('Test &lt;Report&gt;');
    expect(html).toContain('dev');
    expect(html).toContain('prod');
    expect(html).toContain('API_KEY');
    expect(html).toContain('DB_URL');
    expect(html).toContain('Duplicate key');
  });

  it('never includes values', () => {
    const html = renderReport(report);
    expect(html).not.toContain('super-secret-value');
    expect(html).not.toContain('abc123'); // hash not rendered, only length
  });

  it('escapes HTML in keys and messages', () => {
    const evil: ReportData = {
      ...report,
      matrix: {
        environments: ['dev'],
        rows: [{ key: '<script>alert(1)</script>', cells: { dev: { status: 'set' } }, status: 'same' }],
      },
    };
    const html = renderReport(evil);
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;');
  });
});

describe('validateReport', () => {
  it('accepts a valid report', () => {
    expect(validateReport(report)).toBe(report);
  });

  it('rejects invalid data', () => {
    expect(() => validateReport(null)).toThrow();
    expect(() => validateReport({})).toThrow();
    expect(() => validateReport({ title: 'x' })).toThrow();
  });
});

describe('escapeHtml', () => {
  it('escapes all special chars', () => {
    expect(escapeHtml(`<a href="x">&'</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;');
  });
});
