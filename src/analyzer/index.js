// Entry point: analyze({ language, code, settings }) → findings, plus review helpers.

import { analyzeJavaScript } from './javascript.js';
import { analyzePython } from './python.js';
import { activeRules } from './rules.js';
import { SEVERITY_ORDER, summarize, uid } from './common.js';

export const LANGUAGES = [
  { id: 'javascript', label: 'JavaScript', file: 'snippet.js' },
  { id: 'python', label: 'Python', file: 'snippet.py' },
];

export function analyze({ language, code, settings = {} }) {
  const rules = activeRules(language, settings);
  const findings = language === 'python' ? analyzePython(code, rules) : analyzeJavaScript(code, rules);
  return findings.sort(
    (a, b) => a.line - b.line || SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] || a.column - b.column,
  );
}

/** A key that survives small edits: the rule plus the trimmed source line it points at. */
export function findingKey(finding, code) {
  const line = code.split('\n')[finding.line - 1] ?? '';
  return `${finding.ruleId}::${line.trim()}`;
}

function titleFor(code, language) {
  const comment = code.match(language === 'python' ? /^\s*#\s*(.+)$/m : /^\s*\/\/\s*(.+)$/m);
  if (comment) return comment[1].trim().slice(0, 60);
  const fn = code.match(/\b(?:function|def|class)\s+([A-Za-z_$][\w$]*)/);
  return fn ? `${fn[1]}()` : 'Untitled snippet';
}

/** Run a review. When `previous` is given, finding statuses carry over to matching findings. */
export function createReview({ language, code, settings, previous }) {
  const findings = analyze({ language, code, settings });
  if (previous) {
    const old = new Map(previous.findings.map((f) => [findingKey(f, previous.sourceCode), f.status]));
    for (const f of findings) {
      const status = old.get(findingKey(f, code));
      if (status && status !== 'open') f.status = status;
    }
  }
  const review = {
    id: previous?.id ?? uid('rev'),
    title: titleFor(code, language),
    language,
    sourceCode: code,
    createdAt: previous?.createdAt ?? new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    findings: findings.map((f) => ({ ...f, reviewId: previous?.id ?? null })),
  };
  review.findings.forEach((f) => {
    f.reviewId = review.id;
  });
  review.summary = summarize(review.findings);
  return review;
}

/** Compare two versions: which findings were fixed, which are new, which remain. */
export function compareVersions({ language, before, after, settings }) {
  const a = analyze({ language, code: before, settings });
  const b = analyze({ language, code: after, settings });
  const keysA = new Map(a.map((f) => [findingKey(f, before), f]));
  const keysB = new Map(b.map((f) => [findingKey(f, after), f]));
  return {
    fixed: a.filter((f) => !keysB.has(findingKey(f, before))),
    introduced: b.filter((f) => !keysA.has(findingKey(f, after))),
    remaining: b.filter((f) => keysA.has(findingKey(f, after))),
    before: summarize(a),
    after: summarize(b),
  };
}

export { summarize } from './common.js';
export { applyFix, applyFixes } from './common.js';
