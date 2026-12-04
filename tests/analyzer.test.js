import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze, applyFixes, compareVersions, createReview, summarize } from '../src/analyzer/index.js';
import { lineDiff, unifiedPatch } from '../src/analyzer/diff.js';
import { SAMPLES, COMPARE_AFTER, COMPARE_EXAMPLES } from '../src/analyzer/samples.js';
import { reviewMarkdown } from '../src/analyzer/report.js';

const rulesOf = (findings) => findings.map((f) => f.ruleId);
const js = (code, settings) => analyze({ language: 'javascript', code, settings });
const py = (code, settings) => analyze({ language: 'python', code, settings });

test('finds an unused variable and a possible null access (the brief journey)', () => {
  const code = `function show() {\n  const unused = 1;\n  const el = document.querySelector("#x");\n  el.textContent = "hi";\n}\n`;
  const findings = js(code);
  const unused = findings.find((f) => f.ruleId === 'no-unused-vars');
  const nul = findings.find((f) => f.ruleId === 'bugbounty/possible-null');
  assert.equal(unused.line, 2);
  assert.equal(nul.line, 4);
  assert.ok(nul.why && nul.how && nul.question, 'findings carry an explanation, not just a label');
  assert.equal(nul.fix.text, 'if (el) ');
});

test('checked values are not reported as possible null', () => {
  const code = `function show() {\n  const el = document.querySelector("#x");\n  if (el) el.textContent = "hi";\n}\n`;
  assert.ok(!rulesOf(js(code)).includes('bugbounty/possible-null'));
});

test('errors and warnings are distinguishable', () => {
  const findings = analyze({ language: 'javascript', code: SAMPLES[0].code });
  const severities = new Set(findings.map((f) => f.severity));
  assert.ok(severities.has('error'));
  assert.ok(severities.has('warning'));
  assert.ok(severities.has('info'));
});

test('typo in a variable suggests the closest name', () => {
  const f = js(`function t(){ let total = 1; return totl; }`).find((x) => x.ruleId === 'no-undef');
  assert.match(f.message, /Did you mean `total`/);
  assert.equal(f.fix.text, 'total');
});

test('typeof typo is fixed to the real type name', () => {
  const f = js(`const ok = typeof x === "fuction";`).find((x) => x.ruleId === 'valid-typeof');
  assert.equal(f.fix.text, '"function"');
});

test('missing await and async forEach are found', () => {
  const ids = rulesOf(js(`async function a(list){\n  const r = fetch("/x");\n  list.forEach(async (i) => { await i; });\n  return r.ok;\n}\n`));
  assert.ok(ids.includes('bugbounty/missing-await'));
  assert.ok(ids.includes('bugbounty/async-foreach'));
});

test('assignment in a condition is reported once, with a fix', () => {
  const findings = js(`function a(d){ if (d.age = 18) { return 1; } return 0; }`);
  assert.deepEqual(rulesOf(findings).filter((r) => r.startsWith('no-con')), ['no-cond-assign']);
  assert.equal(findings[0].fix.text, 'd.age === 18');
});

test('syntax errors become a single error finding', () => {
  const findings = js(`function (\n`);
  assert.equal(findings.length, 1);
  assert.equal(findings[0].ruleId, 'syntax-error');
  assert.equal(findings[0].severity, 'error');
});

test('rules can be turned off and their severity changed', () => {
  const code = `function t(){ var a = 1; return a; }`;
  assert.ok(rulesOf(js(code)).includes('no-var'));
  assert.ok(!rulesOf(js(code, { 'no-var': { enabled: false } })).includes('no-var'));
  assert.equal(js(code, { 'no-var': { severity: 'error' } }).find((f) => f.ruleId === 'no-var').severity, 'error');
});

test('python: mutable default, None access, bare except, is-literal, missing f-string', () => {
  const ids = rulesOf(py(SAMPLES[2].code));
  for (const id of ['py/mutable-default', 'py/possible-none', 'py/bare-except', 'py/is-literal', 'py/missing-fstring', 'py/unused-import', 'py/none-comparison']) {
    assert.ok(ids.includes(id), `expected ${id}`);
  }
});

test('python: comments and strings do not trigger checks', () => {
  assert.deepEqual(py(`x = 1  # if y == None: print("{name}")\ns = "a == None"\n`), []);
});

test('applying all fixes removes the fixed findings and keeps the code valid', () => {
  for (const sample of SAMPLES) {
    const before = analyze({ language: sample.language, code: sample.code });
    const { code, applied } = applyFixes(sample.code, before.filter((f) => f.fix).map((f) => f.fix));
    assert.ok(applied >= 3, `${sample.id}: applied ${applied}`);
    const after = analyze({ language: sample.language, code });
    assert.ok(after.length < before.length, `${sample.id}: ${before.length} -> ${after.length}`);
    assert.ok(!rulesOf(after).includes('syntax-error'), `${sample.id} still parses`);
  }
});

test('review keeps resolved/dismissed status across re-runs', () => {
  const first = createReview({ language: 'javascript', code: SAMPLES[0].code });
  first.findings[0].status = 'dismissed';
  const again = createReview({ language: 'javascript', code: `\n${SAMPLES[0].code}`, previous: first });
  assert.equal(again.findings[0].status, 'dismissed');
  assert.equal(again.id, first.id);
  assert.equal(again.findings[0].reviewId, first.id);
});

test('summary score drops with open errors', () => {
  const s = summarize([{ severity: 'error', status: 'open' }, { severity: 'warning', status: 'resolved' }]);
  assert.equal(s.score, 78);
  assert.equal(s.grade, 'B');
  assert.equal(s.resolved, 1);
});

test('compare: finds fixed, new and remaining issues between two versions', () => {
  const c = compareVersions({ language: 'javascript', before: SAMPLES[0].code, after: COMPARE_AFTER });
  assert.ok(rulesOf(c.fixed).includes('no-undef'));
  assert.ok(rulesOf(c.introduced).includes('bugbounty/missing-await'));
  assert.ok(c.after.score > c.before.score);
});

test('compare: an edited line keeps its finding as "still there", not fixed + new', () => {
  const c = compareVersions({ language: 'python', ...COMPARE_EXAMPLES.python });
  assert.ok(rulesOf(c.remaining).includes('py/print-debug'));
  assert.deepEqual(rulesOf(c.introduced), ['py/mutable-default']);
  assert.ok(rulesOf(c.fixed).includes('py/mutable-default'), 'the old cart=[] default is fixed');
});

test('dismissed status survives when the line is edited', () => {
  const first = createReview({ language: 'python', code: `def f(name):\n    print("hi {name}")\n` });
  const p = first.findings.find((f) => f.ruleId === 'py/print-debug');
  p.status = 'dismissed';
  const again = createReview({ language: 'python', code: `def f(name):\n    print(f"hi {name}")\n`, previous: first });
  assert.equal(again.findings.find((f) => f.ruleId === 'py/print-debug').status, 'dismissed');
});

test('markdown report lists open findings with severity and line', () => {
  const review = createReview({ language: 'javascript', code: SAMPLES[0].code });
  const md = reviewMarkdown(review, 'cart.js');
  assert.match(md, /^## BugBounty review: Shopping cart/);
  assert.match(md, /score \*\*\d+\/100 \([A-F]\)\*\*/);
  assert.match(md, /\| 🔴 Error \| 11 \| \*\*Undefined variable\*\*/);
  assert.match(md, /not proof of a bug/);
});

test('line diff and unified patch', () => {
  const rows = lineDiff('a\nb\nc', 'a\nB\nc');
  assert.deepEqual(rows.map((r) => r.type), ['same', 'del', 'add', 'same']);
  const patch = unifiedPatch('a\nb\nc', 'a\nB\nc', 'x.js');
  assert.match(patch, /^--- a\/x\.js\n\+\+\+ b\/x\.js\n@@ -1,3 \+1,3 @@\n a\n-b\n\+B\n c\n$/);
  assert.equal(unifiedPatch('same', 'same'), '');
});
