#!/usr/bin/env node
/**
 * Zero-dependency checker for the mechanical frontend-rules.
 *
 * Usage:
 *   node check-frontend-rules.mjs [paths...] [--rule=id:level ...] [--json]
 *
 *   paths       Files or directories to scan (default: current directory).
 *   --rule=id:level  Override one rule (off, warn, error). Repeat as needed.
 *   --json      Print findings as JSON.
 *
 * Exit code: 0 no errors, 1 errors, 2 usage error.
 *
 * Suppress a finding with a comment on the same line or the line above:
 *   eslint-disable-next-line <applicable-rule-id> -- <reason>
 *   frontend-rules-ignore -- <reason>
 */

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import {
  BTN_RULE,
  CLASS_CALLEES,
  CONTEXT_RULES,
  RADIUS_RULE,
  REDUNDANT_BASE,
  STYLE_RULE,
  TOKEN_RULES,
  tokenRegex,
  ruleSettings,
  UsageError,
} from './patterns.mjs';

const IGNORED_DIRS = new Set([
  'node_modules', '.next', '.git', 'dist', 'build', 'out', 'coverage', '.turbo', '.vercel', 'storybook-static',
]);
const CODE_EXT = new Set(['.tsx', '.jsx', '.ts', '.js', '.mjs', '.cjs']);
const JSX_EXT = new Set(['.tsx', '.jsx']);
const APP_DIRS = new Set(['app', 'pages', 'components', 'src']);

const TYPESCRIPT_RULE = {
  id: 'typescript',
  message: 'JavaScript UI file in a Next.js project. Use .ts/.tsx.',
};

/** Replace string delimiters and JS punctuation with spaces so class tokens stand alone. */
function normalize(text) {
  return text.replace(/["'`{},;]/g, ' ').replace(/\$\s/g, ' ');
}

function tokensOf(text) {
  return normalize(text).split(/\s+/).filter(Boolean);
}

function isCommentLine(line) {
  return /^\s*(\/\/|\/\*|\*|\{\s*\/\*)/.test(line);
}

/** True if `line` carries a disable comment of `kind` ('line' | 'next-line') covering this checker. */
function disables(line, kind, ruleId) {
  if (line.includes('frontend-rules-ignore')) return true;
  const m = new RegExp(`eslint-disable-${kind}\\b([^\\n]*)`).exec(line);
  if (!m) return false;
  const listed = m[1].split('--')[0].replace(/\*\/.*$/, '').trim();
  return !listed || listed.split(',').some((name) => name.trim() === ruleId);
}

function suppressed(lines, index, rule, severity) {
  const id = rule.eslintId ?? (rule === RADIUS_RULE || severity === 'warn'
    ? `frontend-rules/${rule.id}` : 'no-restricted-syntax');
  return disables(lines[index] ?? '', 'line', id) || disables(lines[index - 1] ?? '', 'next-line', id);
}

/** Find the end index of a balanced (), {} or quoted region starting at `start`. */
function scanBalanced(text, start) {
  const open = text[start];
  if (open === '"' || open === "'") {
    const end = text.indexOf(open, start + 1);
    return end === -1 ? text.length : end + 1;
  }
  const close = open === '(' ? ')' : '}';
  let depth = 0;
  let quote = null;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (quote) {
      if (ch === '\\') i++;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') quote = ch;
    else if (ch === open) depth++;
    else if (ch === close && --depth === 0) return i + 1;
  }
  return text.length;
}

/** className={...} / className="..." values and cn()/clsx()-style calls. */
function classContexts(text) {
  const contexts = [];
  const attr = /\bclass(?:Name)?=\s*(?=["'{])/g;
  for (let m; (m = attr.exec(text)); ) {
    const start = m.index + m[0].length;
    contexts.push({ start: m.index, end: scanBalanced(text, start), tagStart: text.lastIndexOf('<', m.index) });
  }
  const call = new RegExp(`\\b(?:${CLASS_CALLEES.join('|')})\\s*(?=\\()`, 'g');
  for (let m; (m = call.exec(text)); ) {
    const start = m.index + m[0].length;
    contexts.push({ start: m.index, end: scanBalanced(text, start), tagStart: -1 });
  }
  return contexts;
}

function lineStarts(text) {
  const starts = [0];
  for (let i = 0; i < text.length; i++) if (text[i] === '\n') starts.push(i + 1);
  return starts;
}

function locate(starts, offset) {
  let lo = 0;
  let hi = starts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (starts[mid] <= offset) lo = mid;
    else hi = mid - 1;
  }
  return { line: lo + 1, column: offset - starts[lo] + 1 };
}

export function checkSource(text, file, options = {}) {
  return scanSource(text, file, ruleSettings(options, [TYPESCRIPT_RULE]));
}

function scanSource(text, file, levels) {
  const ext = path.extname(file);
  const findings = [];
  const seen = new Set();
  const lines = text.split('\n');
  const starts = lineStarts(text);
  const active = (rule) => levels[rule.id] !== 'off';

  const report = (rule, offset, detail, message = rule.message) => {
    const { line, column } = locate(starts, offset);
    const key = `${rule.id}:${line}:${detail}`;
    if (seen.has(key) || suppressed(lines, line - 1, rule, levels[rule.id])) return;
    seen.add(key);
    findings.push({ file, line, column, rule: rule.id, severity: levels[rule.id], token: detail, message });
  };

  const contexts = [...CONTEXT_RULES, RADIUS_RULE];
  const scanRules = ext === '.css' ? [...TOKEN_RULES, ...contexts] : TOKEN_RULES;
  const tokenRules = scanRules.filter(active).map((rule) => ({ rule, re: tokenRegex(rule) }));

  // Token rules: every class-like token on non-comment lines (CSS: only @apply lines).
  lines.forEach((line, i) => {
    if (isCommentLine(line)) return;
    if (ext === '.css' && !/@apply\b/.test(line)) return;
    const norm = normalize(line);
    for (const m of norm.matchAll(/\S+/g)) {
      for (const { rule, re } of tokenRules) {
        if (re.test(m[0])) report(rule, starts[i] + m.index, m[0]);
      }
    }
  });

  if (!CODE_EXT.has(ext)) return findings;

  if (JSX_EXT.has(ext) && active(STYLE_RULE)) {
    for (const m of text.matchAll(/\bstyle=\{/g)) report(STYLE_RULE, m.index, 'style={...}');
  }

  const contextRules = contexts.filter(active).map((rule) => ({ rule, re: tokenRegex(rule) }));
  const btnVariant = new RegExp(`^!?${BTN_RULE.variant}!?$`);

  for (const ctx of classContexts(text)) {
    const body = text.slice(ctx.start, ctx.end);
    const tokens = tokensOf(body);
    for (const { rule, re } of contextRules) {
      for (const t of tokens) if (re.test(t)) report(rule, ctx.start, t);
    }
    if (active(BTN_RULE)) {
      const variant = tokens.find((t) => btnVariant.test(t));
      if (variant && !tokens.includes(BTN_RULE.base)) report(BTN_RULE, ctx.start, variant);
    }
    if (active(REDUNDANT_BASE) && ctx.tagStart !== -1) {
      const tag = /^<([a-z][\w]*)/.exec(text.slice(ctx.tagStart, ctx.start));
      const redundant = tag && REDUNDANT_BASE.elements[tag[1]];
      if (redundant && tokens.includes(redundant)) {
        report(REDUNDANT_BASE, ctx.start, redundant, REDUNDANT_BASE.message(tag[1], redundant));
      }
    }
  }
  return findings;
}

function walk(target, files) {
  const stat = fs.statSync(target);
  if (stat.isFile()) {
    files.push(target);
    return;
  }
  for (const entry of fs.readdirSync(target, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!IGNORED_DIRS.has(entry.name) && !entry.name.startsWith('.')) walk(path.join(target, entry.name), files);
    } else if (CODE_EXT.has(path.extname(entry.name)) || entry.name.endsWith('.css')) {
      files.push(path.join(target, entry.name));
    }
  }
}

function isNextProject(root) {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
    return Boolean(pkg.dependencies?.next || pkg.devDependencies?.next);
  } catch {
    return false;
  }
}

function checkTypescript(files, root, severity) {
  if (severity === 'off' || !isNextProject(root)) return [];
  return files
    .filter((f) => {
      const rel = path.relative(root, f);
      const ext = path.extname(f);
      if (ext === '.jsx') return true;
      return ext === '.js' && APP_DIRS.has(rel.split(path.sep)[0]) && !/\.config\.js$/.test(f);
    })
    .map((f) => ({
      file: f, line: 1, column: 1, rule: TYPESCRIPT_RULE.id, severity,
      token: path.extname(f), message: TYPESCRIPT_RULE.message,
    }));
}

export function run(argv, cwd = process.cwd()) {
  const rules = Object.create(null);
  for (const flag of argv.filter(a => a.startsWith('--'))) {
    if (flag === '--json') continue;
    const match = /^--rule=([a-z-]+):([^:]+)$/.exec(flag);
    if (!match) throw new UsageError(`Unknown flag: ${flag}. Use --rule=id:off|warn|error or --json.`);
    rules[match[1]] = match[2];
  }
  const levels = ruleSettings({ rules }, [TYPESCRIPT_RULE]);
  const targets = argv.filter((a) => !a.startsWith('--'));
  const roots = (targets.length ? targets : ['.']).map((t) => path.resolve(cwd, t));
  const files = [];
  for (const r of roots) {
    if (!fs.existsSync(r)) throw new UsageError(`No such path: ${r}`);
    walk(r, files);
  }
  const findings = files.flatMap((f) =>
    scanSource(fs.readFileSync(f, 'utf8'), path.relative(cwd, f) || f, levels),
  );
  findings.push(
    ...checkTypescript(files, cwd, levels.typescript).map((f) => ({ ...f, file: path.relative(cwd, f.file) })),
  );
  findings.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line || a.column - b.column);
  return { findings, fileCount: files.length, json: argv.includes('--json') };
}

function main() {
  let result;
  try {
    result = run(process.argv.slice(2));
  } catch (err) {
    if (err instanceof UsageError) {
      console.error(err.message);
      process.exit(2);
    }
    throw err;
  }
  const { findings, fileCount, json } = result;
  const errors = findings.filter((f) => f.severity === 'error').length;
  if (json) {
    console.log(JSON.stringify(findings, null, 2));
  } else {
    for (const f of findings) {
      console.log(`${f.file}:${f.line}:${f.column}  ${f.severity}  ${f.rule}  ${f.token}  ${f.message}`);
    }
    console.log(`\n${errors} error(s), ${findings.length - errors} warning(s) in ${fileCount} file(s).`);
  }
  process.exit(errors ? 1 : 0);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) main();
