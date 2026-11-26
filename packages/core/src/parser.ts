export type QuoteStyle = 'single' | 'double' | null;

export interface EnvEntry {
  key: string;
  value: string;
  raw: string;
  line: number; // 1-based
  quote: QuoteStyle;
  inlineComment: string | null;
  exported: boolean;
}

export type EnvLine =
  | { type: 'blank'; line: number }
  | { type: 'comment'; line: number; text: string }
  | { type: 'entry'; line: number; entry: EnvEntry };

export interface ParsedEnv {
  lines: EnvLine[];
  entries: EnvEntry[];
  /** Last-wins lookup by key (dotenv semantics). */
  get(key: string): EnvEntry | undefined;
  keys(): string[];
}

const KEY_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;

function unescapeDouble(s: string): string {
  return s.replace(/\\(.)/g, (_m, c: string) => {
    switch (c) {
      case 'n': return '\n';
      case 't': return '\t';
      case 'r': return '\r';
      case '\\': return '\\';
      case '"': return '"';
      case "'": return "'";
      default: return c;
    }
  });
}

function parseEntryLine(raw: string, lineNo: number): EnvEntry | null {
  let s = raw;
  let exported = false;
  const exp = s.match(/^\s*export\s+/);
  if (exp) {
    exported = true;
    s = s.slice(exp[0].length);
  }
  const eq = s.indexOf('=');
  if (eq === -1) return null;
  const key = s.slice(0, eq).trim();
  if (!KEY_RE.test(key)) return null;
  let rest = s.slice(eq + 1);
  let quote: QuoteStyle = null;
  let value = '';
  let inlineComment: string | null = null;

  const trimmed = rest.trimStart();
  if (trimmed.startsWith('"')) {
    quote = 'double';
    const end = findClosing(trimmed, '"');
    if (end === -1) {
      // Unterminated quote: take rest as value, keep raw
      value = unescapeDouble(trimmed.slice(1));
      return { key, value, raw, line: lineNo, quote, inlineComment: null, exported };
    }
    value = unescapeDouble(trimmed.slice(1, end));
    const after = trimmed.slice(end + 1).trim();
    if (after.startsWith('#')) inlineComment = after.slice(1).trim();
  } else if (trimmed.startsWith("'")) {
    quote = 'single';
    const end = trimmed.indexOf("'", 1);
    if (end === -1) {
      value = trimmed.slice(1);
      return { key, value, raw, line: lineNo, quote, inlineComment: null, exported };
    }
    value = trimmed.slice(1, end);
    const after = trimmed.slice(end + 1).trim();
    if (after.startsWith('#')) inlineComment = after.slice(1).trim();
  } else {
    // Unquoted: value ends at inline comment (# preceded by whitespace) or EOL
    const m = trimmed.match(/^([^#]*?)(?:\s+#(.*))?$/);
    if (m) {
      value = m[1].trimEnd();
      if (m[2] !== undefined) inlineComment = m[2].trim();
    } else {
      value = trimmed;
    }
  }
  return { key, value, raw, line: lineNo, quote, inlineComment, exported };
}

function findClosing(s: string, quote: string): number {
  for (let i = 1; i < s.length; i++) {
    if (s[i] === '\\') { i++; continue; }
    if (s[i] === quote) return i;
  }
  return -1;
}

export function parseEnv(text: string): ParsedEnv {
  const lines = text.split(/\r\n|\r|\n/);
  const outLines: EnvLine[] = [];
  const entries: EnvEntry[] = [];

  lines.forEach((raw, idx) => {
    const lineNo = idx + 1;
    const trimmed = raw.trim();
    if (trimmed === '') {
      outLines.push({ type: 'blank', line: lineNo });
      return;
    }
    if (trimmed.startsWith('#')) {
      outLines.push({ type: 'comment', line: lineNo, text: trimmed.slice(1).trim() });
      return;
    }
    const entry = parseEntryLine(raw, lineNo);
    if (entry) {
      entries.push(entry);
      outLines.push({ type: 'entry', line: lineNo, entry });
    } else {
      // Unparseable line: treat as comment-like line to preserve ordering
      outLines.push({ type: 'comment', line: lineNo, text: trimmed });
    }
  });

  // Drop trailing empty line artifact from final newline
  if (outLines.length > 0 && outLines[outLines.length - 1].type === 'blank' && lines[lines.length - 1] === '') {
    outLines.pop();
  }

  const byKey = new Map<string, EnvEntry>();
  for (const e of entries) byKey.set(e.key, e);

  return {
    lines: outLines,
    entries,
    get: (key: string) => byKey.get(key),
    keys: () => [...byKey.keys()],
  };
}
