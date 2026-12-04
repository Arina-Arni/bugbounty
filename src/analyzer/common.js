// Helpers shared by the analyzers: positions, findings, fixes and name matching.

export function uid(prefix = 'id') {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`;
}

/** Offsets where each line starts (index 0 = line 1). */
export function lineStarts(code) {
  const starts = [0];
  for (let i = 0; i < code.length; i += 1) if (code[i] === '\n') starts.push(i + 1);
  return starts;
}

/** 1-based line/column to a 0-based offset, clamped to the code. */
export function toOffset(starts, code, line, column) {
  const l = Math.min(Math.max(line, 1), starts.length);
  return Math.min(starts[l - 1] + Math.max(column, 1) - 1, code.length);
}

/** The full lines a fix touches, before and after applying it. */
export function previewFix(code, fix) {
  const starts = lineStarts(code);
  let first = 0;
  while (first + 1 < starts.length && starts[first + 1] <= fix.range[0]) first += 1;
  let last = first;
  while (last + 1 < starts.length && starts[last + 1] <= Math.max(fix.range[1] - 1, fix.range[0])) last += 1;
  const from = starts[first];
  let to = last + 1 < starts.length ? starts[last + 1] - 1 : code.length;
  if (to < fix.range[1]) to = fix.range[1];
  const before = code.slice(from, to);
  const after = before.slice(0, fix.range[0] - from) + fix.text + before.slice(fix.range[1] - from);
  return { line: first + 1, before, after };
}

export function applyFix(code, fix) {
  return code.slice(0, fix.range[0]) + fix.text + code.slice(fix.range[1]);
}

/** Apply several fixes, skipping any that overlap one already applied. */
export function applyFixes(code, fixes) {
  const sorted = [...fixes].sort((a, b) => b.range[0] - a.range[0]);
  let out = code;
  let limit = Infinity;
  let applied = 0;
  for (const f of sorted) {
    if (f.range[1] > limit) continue;
    out = applyFix(out, f);
    limit = f.range[0];
    applied += 1;
  }
  return { code: out, applied };
}

export function makeFinding(rule, data, code) {
  const fix = data.fix ? { range: data.fix.range, text: data.fix.text, label: data.fixLabel || rule.fixLabel || 'Apply fix' } : null;
  return {
    id: uid('f'),
    ruleId: rule.id,
    language: rule.language,
    severity: rule.severity,
    category: rule.category,
    title: rule.title,
    message: data.message,
    line: data.line,
    column: data.column ?? 1,
    endLine: data.endLine ?? data.line,
    endColumn: data.endColumn ?? (data.column ?? 1) + 1,
    why: rule.why,
    how: rule.how,
    prevent: rule.prevent,
    question: rule.question,
    fix,
    preview: fix ? previewFix(code, fix) : null,
    status: 'open',
  };
}

export function levenshtein(a, b) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j += 1) dp[0][j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return dp[a.length][b.length];
}

/** The closest candidate within a small edit distance, for "did you mean" hints. */
export function closest(word, candidates, maxDistance = 2) {
  let best = null;
  let bestD = Infinity;
  for (const c of new Set(candidates)) {
    if (c === word) continue;
    const d = levenshtein(word.toLowerCase(), c.toLowerCase());
    if (d < bestD && d <= Math.min(maxDistance, Math.max(1, Math.floor(word.length / 3)))) {
      best = c;
      bestD = d;
    }
  }
  return best;
}

export const SEVERITY_ORDER = { error: 0, warning: 1, info: 2 };

/** Counts of open findings and a 0–100 health score. */
export function summarize(findings) {
  const open = findings.filter((f) => f.status === 'open');
  const counts = { error: 0, warning: 0, info: 0 };
  for (const f of open) counts[f.severity] += 1;
  const score = Math.max(0, 100 - counts.error * 22 - counts.warning * 9 - counts.info * 2);
  const grade = score >= 90 ? 'A' : score >= 75 ? 'B' : score >= 55 ? 'C' : score >= 35 ? 'D' : 'F';
  return {
    counts,
    open: open.length,
    total: findings.length,
    resolved: findings.filter((f) => f.status === 'resolved').length,
    dismissed: findings.filter((f) => f.status === 'dismissed').length,
    fixable: open.filter((f) => f.fix).length,
    score,
    grade,
  };
}
