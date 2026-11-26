import * as vscode from 'vscode';
import {
  collectEnvFiles,
  computeDiagnostics,
  buildAutocompleteItems,
  buildDriftPanelData,
  loadEnvFile,
} from './drift-model.js';

let diagnosticCollection: vscode.DiagnosticCollection;
let outputChannel: vscode.OutputChannel;
let panelPanel: DriftPanel | undefined;

export function activate(context: vscode.ExtensionContext): void {
  diagnosticCollection = vscode.languages.createDiagnosticCollection('envdiff');
  outputChannel = vscode.window.createOutputChannel('EnvDiff');
  context.subscriptions.push(diagnosticCollection, outputChannel);

  // Inline warnings: lint diagnostics for .env files
  const updateDiagnostics = (doc?: vscode.TextDocument) => {
    const target = doc ?? vscode.window.activeTextEditor?.document;
    if (!target || target.languageId !== 'dotenv') return;
    const diags = computeDiagnostics(target.getText()).map((d) => {
      const line = Math.min(Math.max(d.line - 1, 0), target.lineCount - 1);
      const range = new vscode.Range(line, 0, line, target.lineAt(line).text.length);
      const diag = new vscode.Diagnostic(range, d.message, d.severity === 'error' ? vscode.DiagnosticSeverity.Error : vscode.DiagnosticSeverity.Warning);
      diag.source = d.source;
      return diag;
    });
    diagnosticCollection.set(target.uri, diags);
  };

  context.subscriptions.push(
    vscode.workspace.onDidChangeTextDocument((e) => { if (e.document.languageId === 'dotenv') updateDiagnostics(e.document); }),
    vscode.workspace.onDidOpenTextDocument((d) => { if (d.languageId === 'dotenv') updateDiagnostics(d); }),
    vscode.window.onDidChangeActiveTextEditor(() => updateDiagnostics()),
  );

  // Key autocomplete
  context.subscriptions.push(
    vscode.languages.registerCompletionItemProvider('dotenv', {
      provideCompletionItems(document) {
        const root = workspaceRoot();
        if (!root) return [];
        const files = collectEnvFiles(root);
        const envs: Record<string, ReturnType<typeof loadEnvFile>> = {};
        for (const f of files) {
          try { envs[f.name] = loadEnvFile(f.path); } catch { /* skip unreadable */ }
        }
        const currentName = relativeName(root, document.uri.fsPath);
        const items = buildAutocompleteItems(envs, currentName);
        return items.map((item) => {
          const ci = new vscode.CompletionItem(item.key, vscode.CompletionItemKind.Property);
          ci.detail = item.state === 'missing' ? 'missing in this file' : `present in: ${item.presentIn.join(', ')}`;
          ci.documentation = new vscode.MarkdownString(item.state === 'missing' ? `**${item.key}** is missing from this file.` : `**${item.key}** is present.`);
          ci.sortText = item.state === 'missing' ? `0_${item.key}` : `1_${item.key}`;
          return ci;
        });
      },
    }),
  );

  // Drift panel
  context.subscriptions.push(
    vscode.commands.registerCommand('envdiff.showDriftPanel', () => {
      if (!panelPanel) {
        panelPanel = new DriftPanel(context.extensionUri);
        context.subscriptions.push(panelPanel);
      }
      panelPanel.show();
    }),
    vscode.commands.registerCommand('envdiff.refresh', () => {
      updateDiagnostics();
      panelPanel?.show();
    }),
  );

  // Initial diagnostics for open .env files
  for (const doc of vscode.workspace.textDocuments) {
    if (doc.languageId === 'dotenv') updateDiagnostics(doc);
  }
}

function workspaceRoot(): string | undefined {
  const folder = vscode.workspace.workspaceFolders?.[0];
  return folder?.uri.fsPath;
}

function relativeName(root: string, fsPath: string): string {
  const rel = fsPath.startsWith(root) ? fsPath.slice(root.length).replace(/^[/\\]/, '') : fsPath;
  return rel;
}

class DriftPanel implements vscode.Disposable {
  private panel: vscode.WebviewPanel | undefined;
  constructor(private readonly extensionUri: vscode.Uri) {}

  show(): void {
    const root = workspaceRoot();
    if (!root) {
      vscode.window.showErrorMessage('EnvDiff: no workspace folder open');
      return;
    }
    const files = collectEnvFiles(root);
    const envs: Record<string, ReturnType<typeof loadEnvFile>> = {};
    for (const f of files) {
      try { envs[f.name] = loadEnvFile(f.path); } catch { /* skip */ }
    }
    const data = buildDriftPanelData(envs);
    outputChannel.appendLine(`EnvDiff: ${data.rows.length} keys across ${data.environments.length} environments, drift=${data.hasDrift}`);
    const html = renderPanelHtml(data);
    if (!this.panel) {
      this.panel = vscode.window.createWebviewPanel('envdiffDrift', 'EnvDiff Drift', vscode.ViewColumn.One, {
        enableScripts: false,
        retainContextWhenHidden: true,
      });
      this.panel.onDidDispose(() => { this.panel = undefined; });
    }
    this.panel.title = 'EnvDiff Drift';
    this.panel.webview.html = html;
  }

  dispose(): void {
    this.panel?.dispose();
    this.panel = undefined;
  }
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function renderPanelHtml(data: { environments: string[]; rows: { key: string; cells: Record<string, string>; status: string }[]; hasDrift: boolean }): string {
  const head = data.environments.map((e) => `<th>${escapeHtml(e)}</th>`).join('');
  const rows = data.rows.map((r) => {
    const cells = data.environments.map((e) => {
      const s = r.cells[e] ?? 'missing';
      return `<td class="cell cell-${escapeHtml(s)}">${escapeHtml(s)}</td>`;
    }).join('');
    return `<tr><td class="key">${escapeHtml(r.key)}</td>${cells}<td class="status">${escapeHtml(r.status)}</td></tr>`;
  }).join('\n');
  const banner = data.hasDrift
    ? '<div class="banner drift">Drift detected — values are never shown.</div>'
    : '<div class="banner ok">No drift detected.</div>';
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><style>
body{font-family:var(--vscode-font-family);color:var(--vscode-foreground);padding:1rem;max-width:1000px}
table{border-collapse:collapse;width:100%} th,td{border:1px solid var(--vscode-panel-border);padding:.35rem .5rem;text-align:left;font-size:.85rem}
th{background:var(--vscode-editor-lineHighlightBackground)} .key{font-family:var(--vscode-editor-font-family)}
.cell-missing{background:#fee2e2;color:#b91c1c}.cell-empty{background:#fef3c7;color:#b45309}.cell-set{background:#dcfce7;color:#166534}
.status{font-weight:600}.banner{padding:.5rem .75rem;border-radius:6px;margin-bottom:1rem}
.banner.drift{background:#fee2e2;color:#b91c1c}.banner.ok{background:#dcfce7;color:#166534}
footer{color:var(--vscode-descriptionForeground);font-size:.75rem;margin-top:1rem}
</style></head><body>
<h1>EnvDiff Drift</h1>
${banner}
<table><thead><tr><th>Key</th>${head}<th>Status</th></tr></thead><tbody>${rows}</tbody></table>
<footer>Values are never included. Key names and status only.</footer>
</body></html>`;
}

export function deactivate(): void {}
