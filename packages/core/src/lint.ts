import { parseEnv, type ParsedEnv } from './parser.js';

export type LintRule =
  | 'duplicate-key'
  | 'unquoted-value'
  | 'trailing-whitespace'
  | 'empty-value';

export type LintSeverity = 'warning' | 'error';

export interface LintIssue {
  rule: LintRule;
  severity: LintSeverity;
  line: number; // 1-based
  key?: string;
  message: string;
}

export interface LintResult {
  issues: LintIssue[];
  parsed: ParsedEnv;
}

export function lintEnv(text: string): LintResult {
  const parsed = parseEnv(text);
  const issues: LintIssue[] = [];
  const rawLines = text.split(/\r\n|\r|\n/);

  // Trailing whitespace on any raw line
  rawLines.forEach((raw, idx) => {
    if (/[ \t]+$/.test(raw)) {
      issues.push({
        rule: 'trailing-whitespace',
        severity: 'warning',
        line: idx + 1,
        message: 'Line has trailing whitespace',
      });
    }
  });

  // Duplicates
  const seen = new Map<string, number[]>();
  for (const e of parsed.entries) {
    const arr = seen.get(e.key) ?? [];
    arr.push(e.line);
    seen.set(e.key, arr);
  }
  for (const [key, lines] of seen) {
    if (lines.length > 1) {
      for (const line of lines) {
        issues.push({
          rule: 'duplicate-key',
          severity: 'error',
          line,
          key,
          message: `Duplicate key "${key}" (${lines.length} occurrences)`,
        });
      }
    }
  }

  // Unquoted values and empty values
  for (const e of parsed.entries) {
    if (e.quote === null && e.value !== '') {
      issues.push({
        rule: 'unquoted-value',
        severity: 'warning',
        line: e.line,
        key: e.key,
        message: `Value for "${e.key}" is unquoted`,
      });
    }
    if (e.value === '') {
      issues.push({
        rule: 'empty-value',
        severity: 'warning',
        line: e.line,
        key: e.key,
        message: `Key "${e.key}" has an empty value`,
      });
    }
  }

  issues.sort((a, b) => a.line - b.line || a.rule.localeCompare(b.rule));
  return { issues, parsed };
}
