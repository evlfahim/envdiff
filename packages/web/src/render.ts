import type { ReportData } from 'envdiff-core';

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function statusClass(status: string): string {
  const safe = /^[a-z-]+$/.test(status) ? status : 'unknown';
  return `status-${safe}`;
}

function renderMatrix(report: ReportData): string {
  const head = report.environments.map((e) => `<th>${escapeHtml(e)}</th>`).join('');
  const rows = report.matrix.rows
    .map((row) => {
      const cells = report.environments
        .map((env) => {
          const cell = row.cells[env];
          const status = cell ? cell.status : 'missing';
          const fp = cell?.fingerprint;
          const fpHtml = fp ? `<span class="fp">len ${fp.length}</span>` : '';
          return `<td class="cell ${statusClass(status)}">${escapeHtml(status)}${fpHtml}</td>`;
        })
        .join('');
      return `<tr><td class="key">${escapeHtml(row.key)}</td>${cells}<td class="row-status ${statusClass(row.status)}">${escapeHtml(row.status)}</td></tr>`;
    })
    .join('\n');
  return `<table class="matrix">
<thead><tr><th>Key</th>${head}<th>Status</th></tr></thead>
<tbody>
${rows}
</tbody>
</table>`;
}

function renderLint(report: ReportData): string {
  const sections = report.environments
    .map((env) => {
      const issues = report.lint[env] ?? [];
      const items =
        issues.length === 0
          ? '<p class="ok">No issues.</p>'
          : `<ul>${issues
              .map(
                (i) =>
                  `<li><span class="sev sev-${escapeHtml(i.severity)}">${escapeHtml(i.severity)}</span> line ${i.line}: ${escapeHtml(i.message)}</li>`,
              )
              .join('')}</ul>`;
      return `<section class="lint-section"><h2>${escapeHtml(env)}</h2>${items}</section>`;
    })
    .join('\n');
  return `<h2>Lint</h2>${sections}`;
}

/** Render a full report as an HTML string. Never includes values. */
export function renderReport(report: ReportData): string {
  return `<article class="report">
<header>
<h1>${escapeHtml(report.title)}</h1>
<p class="meta">Generated: ${escapeHtml(report.generatedAt)} &middot; Environments: ${escapeHtml(report.environments.join(', '))}</p>
</header>
<h2>Drift matrix</h2>
${renderMatrix(report)}
${renderLint(report)}
<footer>Values are never included in this report.</footer>
</article>`;
}

/** Validate a parsed JSON object looks like a ReportData. Throws otherwise. */
export function validateReport(data: unknown): ReportData {
  if (typeof data !== 'object' || data === null) throw new Error('Report must be an object');
  const d = data as Record<string, unknown>;
  if (typeof d.title !== 'string') throw new Error('Missing title');
  if (!Array.isArray(d.environments)) throw new Error('Missing environments');
  const matrix = d.matrix as Record<string, unknown> | undefined;
  if (!matrix || !Array.isArray(matrix.rows)) throw new Error('Missing matrix.rows');
  if (typeof d.lint !== 'object' || d.lint === null) throw new Error('Missing lint');
  return data as ReportData;
}
