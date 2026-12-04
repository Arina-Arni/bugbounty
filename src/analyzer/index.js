// Entry point: analyze({ language, code, settings }) → findings, plus review helpers.

import { analyzeJavaScript } from './javascript.js';
import { analyzePython } from './python.js';
import { analyzeCpp } from './cpp.js';
import { activeRules } from './rules.js';
import { SEVERITY_ORDER, levenshtein, summarize, uid } from './common.js';

export const LANGUAGES = [
  { id: 'javascript', label: 'JavaScript', file: 'snippet.js' },
  { id: 'python', label: 'Python', file: 'snippet.py' },
  { id: 'cpp', label: 'C++', file: 'snippet.cpp' },
];

export function analyze({ language, code, settings = {} }) {
  const rules = activeRules(language, settings);
  const findings =
    language === 'python' ? analyzePython(code, rules) : language === 'cpp' ? analyzeCpp(code, rules) : analyzeJavaScript(code, rules);
  return findings.sort(
    (a, b) => a.line - b.line || SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] || a.column - b.column,
  );
}

const lineText = (code, line) => (code.split('\n')[line - 1] ?? '').trim();

/** A key that survives moved lines: the rule plus the trimmed source line it points at. */
export function findingKey(finding, code) {
  return `${finding.ruleId}::${lineText(code, finding.line)}`;
}

function similarity(a, b) {
  if (a === b) return 1;
  const max = Math.max(a.length, b.length);
  return max ? 1 - levenshtein(a, b) / max : 1;
}

/**
 * Pair findings of an old version with findings of a new version.
 * Pass 1: same rule on an identical line. Pass 2: same rule on a similar line (an edited line).
 * Returns a Map from new-finding index to the matching old finding.
 */
export function matchFindings(oldFindings, oldCode, newFindings, newCode) {
  const oldText = oldFindings.map((f) => lineText(oldCode, f.line));
  const newText = newFindings.map((f) => lineText(newCode, f.line));
  const used = new Set();
  const pairs = new Map();
  newFindings.forEach((f, j) => {
    const i = oldFindings.findIndex((g, k) => !used.has(k) && g.ruleId === f.ruleId && oldText[k] === newText[j]);
    if (i >= 0) {
      used.add(i);
      pairs.set(j, oldFindings[i]);
    }
  });
  newFindings.forEach((f, j) => {
    if (pairs.has(j)) return;
    let best = -1;
    let bestScore = 0.6;
    oldFindings.forEach((g, k) => {
      if (used.has(k) || g.ruleId !== f.ruleId) return;
      const s = similarity(oldText[k], newText[j]);
      if (s >= bestScore) {
        best = k;
        bestScore = s;
      }
    });
    if (best >= 0) {
      used.add(best);
      pairs.set(j, oldFindings[best]);
    }
  });
  return pairs;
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
    const pairs = matchFindings(previous.findings, previous.sourceCode, findings, code);
    findings.forEach((f, j) => {
      const status = pairs.get(j)?.status;
      if (status && status !== 'open') f.status = status;
    });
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
  const pairs = matchFindings(a, before, b, after);
  const matchedOld = new Set(pairs.values());
  return {
    fixed: a.filter((f) => !matchedOld.has(f)),
    introduced: b.filter((_, j) => !pairs.has(j)),
    remaining: b.filter((_, j) => pairs.has(j)),
    before: summarize(a),
    after: summarize(b),
  };
}

export { summarize } from './common.js';
export { applyFix, applyFixes } from './common.js';
