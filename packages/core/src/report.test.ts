import { describe, it, expect } from 'vitest';
import { buildReportWithLint, toMarkdown, toHtml, toJson } from './report.js';

const texts = {
  dev: 'API_KEY=supersecret\nPLAIN=\n',
  prod: 'API_KEY=differentsecret\nOTHER=x\n',
};

describe('report exporters', () => {
  const report = buildReportWithLint(texts, { generatedAt: '2026-01-01T00:00:00.000Z' });

  it('markdown contains no values', () => {
    const md = toMarkdown(report);
    expect(md).not.toContain('supersecret');
    expect(md).not.toContain('differentsecret');
    expect(md).toContain('API_KEY');
    expect(md).toContain('Drift matrix');
  });

  it('html contains no values and escapes content', () => {
    const html = toHtml(report);
    expect(html).not.toContain('supersecret');
    expect(html).not.toContain('differentsecret');
    expect(html).toContain('<table>');
    expect(html).toContain('API_KEY');
  });

  it('json contains no values and is parseable', () => {
    const json = toJson(report);
    expect(json).not.toContain('supersecret');
    expect(json).not.toContain('differentsecret');
    const parsed = JSON.parse(json);
    expect(parsed.environments).toEqual(['dev', 'prod']);
    expect(parsed.matrix.rows.length).toBeGreaterThan(0);
  });

  it('includes lint issues without values', () => {
    const md = toMarkdown(report);
    expect(md).toContain('empty value');
    // empty value message includes key name but not value
    expect(md).not.toContain('PLAIN=');
  });

  it('html escapes HTML in keys', () => {
    const r = buildReportWithLint({ dev: 'A=<script>alert(1)</script>\n' });
    const html = toHtml(r);
    expect(html).not.toContain('<script>alert(1)</script>');
  });
});
