import { renderReport, validateReport } from './render.js';

function loadReport(url: string): Promise<string> {
  return fetch(url).then((r) => {
    if (!r.ok) throw new Error(`Failed to load report: ${r.status} ${r.statusText}`);
    return r.text();
  });
}

async function main(): Promise<void> {
  const params = new URLSearchParams(window.location.search);
  const url = params.get('report') ?? 'report.json';
  const app = document.getElementById('app');
  if (!app) return;
  try {
    const raw = await loadReport(url);
    const report = validateReport(JSON.parse(raw));
    app.innerHTML = renderReport(report);
  } catch (err) {
    app.innerHTML = `<div class="error"><h1>Could not load report</h1><p>${String(err instanceof Error ? err.message : err)}</p><p>Usage: open this page with <code>?report=path/to/report.json</code></p></div>`;
  }
}

void main();
