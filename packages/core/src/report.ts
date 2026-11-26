import { redactMatrix, type RedactedMatrix } from './redact.js';
import { lintEnv, type LintIssue } from './lint.js';
import type { ParsedEnv } from './parser.js';

export interface ReportData {
  title: string;
  generatedAt: string;
  environments: string[];
  matrix: RedactedMatrix;
  lint: Record<string, LintIssue[]>;
}

export interface ReportOptions {
  title?: string;
  generatedAt?: string;
}

/** Build a report including lint issues, given raw texts per environment. */
export function buildReportWithLint(
  texts: Record<string, string>,
  opts: ReportOptions = {},
): ReportData {
  const environments = Object.keys(texts);
  const envs: Record<string, ParsedEnv> = {};
  const lint: Record<string, LintIssue[]> = {};
  for (const env of environments) {
    const result = lintEnv(texts[env]);
    envs[env] = result.parsed;
    lint[env] = result.issues;
  }
  return {
    title: opts.title ?? 'EnvDiff Report',
    generatedAt: opts.generatedAt ?? new Date().toISOString(),
    environments,
    matrix: redactMatrix(envs),
    lint,
  };
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function statusBadge(status: string): string {
  return status;
}

export function toMarkdown(report: ReportData): string {
  const lines: string[] = [];
  lines.push(`# ${report.title}`);
  lines.push('');
  lines.push(`Generated: ${report.generatedAt}`);
  lines.push('');
  lines.push(`Environments: ${report.environments.join(', ')}`);
  lines.push('');
  lines.push('## Drift matrix');
  lines.push('');
  lines.push(`| Key | ${report.environments.join(' | ')} | Status |`);
  lines.push(`| --- | ${report.environments.map(() => '---').join(' | ')} | --- |`);
  for (const row of report.matrix.rows) {
    const cells = report.environments.map((env) => {
      const cell = row.cells[env];
      if (!cell) return 'missing';
      return statusBadge(cell.status);
    });
    lines.push(`| ${row.key} | ${cells.join(' | ')} | ${row.status} |`);
  }
  lines.push('');
  lines.push('## Lint');
  lines.push('');
  for (const env of report.environments) {
    const issues = report.lint[env] ?? [];
    lines.push(`### ${env}`);
    if (issues.length === 0) {
      lines.push('No issues.');
    } else {
      for (const issue of issues) {
        lines.push(`- [${issue.severity}] line ${issue.line}: ${issue.message}`);
      }
    }
    lines.push('');
  }
  lines.push('_Values are never included in this report._');
  return lines.join('\n');
}

export function toHtml(report: ReportData): string {
  const rows = report.matrix.rows
    .map((row) => {
      const cells = report.environments
        .map((env) => {
          const cell = row.cells[env];
          const status = cell ? cell.status : 'missing';
          return `<td class="cell cell-${escapeHtml(status)}">${escapeHtml(status)}</td>`;
        })
        .join('');
      return `<tr><td class="key">${escapeHtml(row.key)}</td>${cells}<td class="status">${escapeHtml(row.status)}</td></tr>`;
    })
    .join('\n');
  const lintSections = report.environments
    .map((env) => {
      const issues = report.lint[env] ?? [];
      const items =
        issues.length === 0
          ? '<p>No issues.</p>'
          : `<ul>${issues
              .map(
                (i) =>
                  `<li><span class="sev sev-${escapeHtml(i.severity)}">${escapeHtml(i.severity)}</span> line ${i.line}: ${escapeHtml(i.message)}</li>`,
              )
              .join('')}</ul>`;
      return `<section><h2>${escapeHtml(env)}</h2>${items}</section>`;
    })
    .join('\n');
  const head = report.environments.map((e) => `<th>${escapeHtml(e)}</th>`).join('');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(report.title)}</title>
<style>
body{font-family:system-ui,sans-serif;max-width:1100px;margin:2rem auto;padding:0 1rem;color:#1f2937}
h1{font-size:1.6rem} table{border-collapse:collapse;width:100%;margin:1rem 0}
th,td{border:1px solid #e5e7eb;padding:.4rem .6rem;text-align:left;font-size:.9rem}
th{background:#f3f4f6} .key{font-family:ui-monospace,monospace}
.cell-missing{background:#fee2e2}.cell-empty{background:#fef3c7}.cell-set{background:#dcfce7}
.sev-error{color:#b91c1c;font-weight:600}.sev-warning{color:#b45309;font-weight:600}
.status{font-weight:600} footer{color:#6b7280;font-size:.8rem;margin-top:2rem}
</style>
</head>
<body>
<h1>${escapeHtml(report.title)}</h1>
<p>Generated: ${escapeHtml(report.generatedAt)} &middot; Environments: ${escapeHtml(report.environments.join(', '))}</p>
<h2>Drift matrix</h2>
<table>
<thead><tr><th>Key</th>${head}<th>Status</th></tr></thead>
<tbody>
${rows}
</tbody>
</table>
<h2>Lint</h2>
${lintSections}
<footer>Values are never included in this report.</footer>
</body>
</html>
`;
}

export function toJson(report: ReportData): string {
  return JSON.stringify(report, null, 2);
}
